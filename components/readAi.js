// "Connect Claude Code" / "Connect Codex": the person picks the folder, we read the logs
// right here in the browser and keep only totals. Nothing is uploaded.

import { EXTRA, longest, packDays, topModels } from '../lib/burn.mjs';
import { addCost, total as price } from '../lib/prices.mjs';

const GAP = 30 * 60 * 1000;

export function canPickFolder() {
  return typeof window !== 'undefined' && ('showDirectoryPicker' in window || 'webkitdirectory' in document.createElement('input'));
}

// ---- collect .jsonl files from a picked folder (File System Access API, or <input webkitdirectory>)
async function pickFiles(want) {
  if ('showDirectoryPicker' in window) {
    const root = await window.showDirectoryPicker({ id: `burn-${want}`, mode: 'read' });
    // accept ~/.claude or ~/.claude/projects, ~/.codex or ~/.codex/sessions
    let dir = root;
    const sub = want === 'claude' ? 'projects' : 'sessions';
    try { dir = await root.getDirectoryHandle(sub); } catch {}
    const out = [];
    const walk = async (d) => {
      for await (const [name, h] of d.entries()) {
        if (h.kind === 'directory') await walk(h);
        else if (name.endsWith('.jsonl')) out.push(h);
      }
    };
    await walk(dir);
    return { name: root.name, files: out, lazy: true };
  }
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file'; input.webkitdirectory = true; input.multiple = true;
    input.onchange = () => {
      const files = [...input.files].filter((f) => f.name.endsWith('.jsonl'));
      resolve({ name: files[0]?.webkitRelativePath.split('/')[0] || '', files, lazy: false });
    };
    input.oncancel = () => reject(new DOMException('cancelled', 'AbortError'));
    input.click();
  });
}

async function eachLine(file, fn) {
  const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) { fn(buf.slice(0, i)); buf = buf.slice(i + 1); }
  }
  if (buf) fn(buf);
}

const num = (line, key, from = 0) => {
  const i = line.indexOf(`"${key}":`, from);
  if (i < 0) return 0;
  return parseInt(line.slice(i + key.length + 3, i + key.length + 20), 10) || 0;
};
const str = (line, key, from = 0) => {
  const i = line.indexOf(`"${key}":"`, from);
  if (i < 0) return null;
  const j = line.indexOf('"', i + key.length + 4);
  return line.slice(i + key.length + 4, j);
};

function wallHours(spans) {
  spans.sort((a, b) => a[0] - b[0]);
  let ms = 0, cs = -1, ce = -1;
  for (const [a, b] of spans) { if (a > ce) { if (ce > cs) ms += ce - cs; cs = a; ce = b; } else ce = Math.max(ce, b); }
  if (ce > cs) ms += ce - cs;
  return Math.round(ms / 36e5);
}

/**
 * Reads one tool's logs. Returns { tool, h, s, m, t, d, mod, days:Set, byHour:number[] }.
 * onProgress(fraction, label)
 */
export async function connectTool(want, year, onProgress) {
  const picked = await pickFiles(want);
  const start = Date.UTC(year, 0, 1), end = Date.UTC(year + 1, 0, 1);
  const files = [];
  for (const f of picked.files) {
    const file = picked.lazy ? await f.getFile() : f;
    if (file.lastModified >= start) files.push({ file, handle: picked.lazy ? f : null }); // older files can't hold this year
  }
  if (!files.length) throw new Error(want === 'claude'
    ? 'No Claude Code logs from this year in that folder. The right one is ~/.claude, hidden by default: follow the steps above.'
    : 'No Codex logs from this year in that folder. The right one is ~/.codex, hidden by default: follow the steps above.');

  const total = files.reduce((a, f) => a + f.file.size, 0) || 1;
  let readBytes = 0, lastYield = performance.now();
  const r = { bill: { usd: 0, blind: 0 }, tool: want, sessions: new Set(), m: 0, t: 0, models: {}, days: new Set(), spans: [], byHour: Array(24).fill(0), u: 0, l: 0, k: [0, 0, 0], day: Array(366).fill(0) };
  const seen = new Set();

  // read one file into its own tally; only merged when the whole file was read
  const readOne = async (file) => {
    const f = { bill: { usd: 0, blind: 0 }, times: [], m: 0, t: 0, models: {}, sessions: new Set(), days: new Set(), byHour: Array(24).fill(0), ids: [], local: new Set(), u: 0, k: [0, 0, 0], day: Array(366).fill(0) };
    let codexTokens = 0, use = null, codexModel = null, inYear = false;
    await eachLine(file, (line) => {
      const ts = str(line, 'timestamp');
      if (!ts) return;
      const t = Date.parse(ts);
      if (!(t >= start && t < end)) return;
      inYear = true;
      f.times.push(t);
      const day = Math.floor((t - start) / 864e5);
      if (want === 'claude') {
        if (!line.includes('"type":"assistant"')) return;
        const u = line.lastIndexOf('"usage":{');
        if (u < 0) return;
        for (let i = line.indexOf('"id":"toolu_'); i >= 0; i = line.indexOf('"id":"toolu_', i + 12)) { const tool = line.slice(i + 6, line.indexOf('"', i + 6)); if (!seen.has(tool) && !f.local.has(tool)) { f.local.add(tool); f.ids.push(tool); f.u++; } }
        const mi = line.indexOf('"id":"msg_');
        const id = mi >= 0 ? line.slice(mi + 6, line.indexOf('"', mi + 6)) : (str(line, 'requestId') || ts);
        if (seen.has(id) || f.local.has(id)) return;
        f.local.add(id); f.ids.push(id);
        f.m++;
        const k = [num(line, 'input_tokens', u) + num(line, 'cache_creation_input_tokens', u), num(line, 'output_tokens', u), num(line, 'cache_read_input_tokens', u)], sum = k[0] + k[1] + k[2];
        f.t += sum; f.day[day] += sum; k.forEach((n, i) => { f.k[i] += n; });
        const model = str(line, 'model'), wrote = num(line, 'cache_creation_input_tokens', u), hour = num(line, 'ephemeral_1h_input_tokens', u); if (sum) addCost(f.bill, model, [k[0] - wrote, wrote - hour, hour, k[2], k[1]]);
        if (model && !model.startsWith('<')) f.models[model] = (f.models[model] || 0) + 1;
        const sid = str(line, 'sessionId'); if (sid) f.sessions.add(sid);
        f.days.add(day);
        f.byHour[new Date(t).getHours()]++;
      } else {
        if (line.includes('"type":"turn_context"')) codexModel = str(line, 'model') || codexModel;
        if (line.includes('"type":"token_count"')) {
          const i = line.indexOf('"total_token_usage"');
          const now = i >= 0 ? num(line, 'total_tokens', i) : 0, cached = num(line, 'cached_input_tokens', i);
          if (now > codexTokens) { f.day[day] += now - codexTokens; codexTokens = now; const a = use || [0, 0, 0]; use = [num(line, 'input_tokens', i) - cached, num(line, 'output_tokens', i), cached]; const [i0, o0, c0] = use.map((n, j) => Math.max(0, n - a[j])); addCost(f.bill, codexModel, [i0, 0, 0, c0, o0]); }
        }
        if (line.includes('"type":"response_item"') && /"type":"\w+_call"/.test(line.slice(0, 400))) f.u++;
        if (line.includes('"role":"assistant"') && line.includes('"type":"message"')) { f.m++; f.byHour[new Date(t).getHours()]++; }
        f.days.add(day);
      }
    });
    if (want === 'codex' && inYear) { f.sessions.add(file.name); f.t += codexTokens; if (use) f.k = use; if (codexModel) f.models[codexModel] = (f.models[codexModel] || 0) + f.m; }
    return f;
  };

  for (const { file, handle } of files) {
    let f = null;
    try { f = await readOne(file); }
    catch {
      // the file changed while we read it (a session still running): read a fresh copy once
      try { if (handle) f = await readOne(await handle.getFile()); } catch {}
    }
    if (f) {
      f.ids.forEach((id) => seen.add(id));
      r.bill.usd += f.bill.usd; r.bill.blind += f.bill.blind; r.m += f.m; r.t += f.t; r.u += f.u; f.k.forEach((n, i) => { r.k[i] += n; }); f.day.forEach((n, i) => { r.day[i] += n; });
      for (const [k, v] of Object.entries(f.models)) r.models[k] = (r.models[k] || 0) + v;
      f.sessions.forEach((x) => r.sessions.add(x));
      f.days.forEach((x) => r.days.add(x));
      f.byHour.forEach((n, i) => { r.byHour[i] += n; });
      f.times.sort((a, b) => a - b);
      const own = []; for (let i = 1; i < f.times.length; i++) if (f.times[i] - f.times[i - 1] <= GAP) own.push([f.times[i - 1], f.times[i]]);
      r.l = Math.max(r.l, longest(own)); for (const s of own) r.spans.push(s);
    }
    readBytes += file.size;
    if (performance.now() - lastYield > 60) { onProgress && onProgress(readBytes / total); await new Promise((res) => setTimeout(res, 0)); lastYield = performance.now(); }
  }
  onProgress && onProgress(1);
  const mod = Object.entries(r.models).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  return { tool: want, h: wallHours(r.spans), s: r.sessions.size, m: r.m, t: r.t, d: r.days.size, mod, days: r.days, byHour: r.byHour,
    usd: price(r.bill, r.t), u: r.u, l: Math.round(r.l * 10), k: r.k, ms: topModels(r.models), pk: Math.max(...r.day), dt: r.t ? packDays(r.day) : '' };
}

// On your own computer, no folder to pick: the app reads both tools itself (app/local/ai). Returns the AI year, ready for the card
export async function readHere(year, onProgress, signal) {
  const res = await fetch(`/local/ai?year=${year}`, { method: 'POST', signal });
  if (!res.ok || !res.body) throw new Error('Could not read your logs.');
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader(); let buf = '', ai = null;
  for (;;) {
    const { value, done } = await reader.read(); if (done) break;
    buf += value; const lines = buf.split('\n'); buf = lines.pop();
    for (const l of lines) { const m = JSON.parse(l); if (m.err) throw new Error(m.err); if (m.ai) ai = m.ai; else onProgress(m.p); }
  }
  if (!ai) throw new Error('Could not read your logs.');
  if (!ai.c.t && !ai.x.t && !ai.c.s && !ai.x.s) throw new Error(`No Claude Code or Codex logs from ${year} on this computer.`);
  return ai;
}

const EMPTY = { h: 0, s: 0, m: 0, t: 0, d: 0, mod: null, ...EXTRA };

// Merge a freshly read tool into the card's AI totals, and encode them for the link.
export function mergeAi(prev, got, year) {
  const pick = (x) => ({ h: x.h, s: x.s, m: x.m, t: x.t, d: x.d, mod: x.mod, ...Object.fromEntries(Object.keys(EXTRA).map((k) => [k, x[k] ?? EXTRA[k]])) });
  const c = got.tool === 'claude' ? pick(got) : (prev?.c || EMPTY);
  const x = got.tool === 'codex' ? pick(got) : (prev?.x || EMPTY);
  const days = new Set([...(prev?.days || []), ...got.days]);
  const hours = { ...prev?.hours, [got.tool]: got.byHour }; // per tool, so "Read again" replaces instead of adding
  const byHour = got.byHour.map((_, i) => Object.values(hours).reduce((a, h) => a + h[i], 0));
  const hr = byHour.some(Boolean) ? byHour.indexOf(Math.max(...byHour)) : (prev?.hr ?? 0);
  const bits = new Uint8Array(47);
  for (const d of days) if (d >= 0 && d < 372) bits[d >> 3] |= 1 << (d & 7);
  const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const mx = Math.max(1, ...byHour);
  const bh = byHour.some(Boolean) ? byHour.map((n) => Math.round((9 * n) / mx)).join('') : (prev?.bh || '');
  const data = { v: 1, y: year, c, x, hr, bh, ad: b64(bits) };
  const raw = b64(new TextEncoder().encode(JSON.stringify(data)));
  return { c, x, hr, bh, days: [...days].sort((a, b) => a - b), byHour, hours, raw };
}

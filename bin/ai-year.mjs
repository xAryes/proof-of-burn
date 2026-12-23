#!/usr/bin/env node
// npm run ai: your year with Claude Code and Codex, read from the logs on this computer.
// Only totals leave your machine (they go in the link to your card). No prompts, no code, no file names.
//
//   node bin/ai-year.mjs <github-username> [--year 2026] [--site https://...] [--no-open] [--json]
//   --json is what the button on the card page uses: progress, then the totals, one JSON per line. It opens nothing.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';
import { longest, packDays, topModels } from '../lib/burn.mjs';
import { addCost, total } from '../lib/prices.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const YEAR = Number(flag('--year', new Date().getFullYear() - (new Date().getMonth() === 0 ? 1 : 0))) // in January, still last year;
const SITE = (flag('--site', process.env.SITE_URL || 'http://localhost:3950')).replace(/\/$/, '');
let login = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!login) { try { login = execFileSync('gh', ['api', 'user', '--jq', '.login'], { encoding: 'utf8' }).trim(); } catch {} }
if (!login) { console.error('Usage: node bin/ai-year.mjs <github-username>'); process.exit(1); }

const HOME = os.homedir(), JSON_OUT = args.includes('--json');
const CLAUDE = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(HOME, '.claude'), 'projects'), CODEX = path.join(process.env.CODEX_HOME || path.join(HOME, '.codex'), 'sessions');
const GAP = 30 * 60 * 1000; // a pause longer than 30 min ends a stretch of work
const yearStart = Date.UTC(YEAR, 0, 1), yearEnd = Date.UTC(YEAR + 1, 0, 1);
const dayIndex = (t) => Math.floor((t - yearStart) / 864e5);

function walk(dir, out = []) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.jsonl')) out.push(p);
  }
  return out;
}

const claudeFiles = walk(CLAUDE), codexFiles = walk(CODEX);
let all = 0, told = 0;
if (JSON_OUT) for (const f of [...claudeFiles, ...codexFiles]) { try { const st = fs.statSync(f); if (st.isFile() && st.mtimeMs >= yearStart) all += st.size; } catch {} }

let read = 0;
async function lines(file, fn) {
  // files can vanish or be links to nowhere; skip those
  let st;
  try { st = fs.statSync(file); } catch { return; }
  if (!st.isFile() || st.mtimeMs < yearStart) return; // last written before the year: nothing to count
  const step = (n) => {
    read += n;
    if (JSON_OUT && Date.now() - told > 150) { told = Date.now(); console.log(JSON.stringify({ p: Math.min(0.99, read / (all || 1)) })); }
  };
  if (!JSON_OUT && process.stderr.isTTY) process.stderr.write(`\rReading your logs… ${(read / 1e9).toFixed(1)} GB (years of heavy use take several minutes)`);
  const input = fs.createReadStream(file);
  input.on('error', () => {}); input.on('data', (c) => step(c.length));
  try {
    const rl = readline.createInterface({ input, crlfDelay: Infinity });
    for await (const l of rl) { if (!l) continue; try { fn(JSON.parse(l)); } catch {} }
  } catch {}
}

// stretches of activity in one session (gaps over 30 min split them)
function spans(times, tool) {
  const out = [];
  times.sort((a, b) => a - b);
  for (let i = 1; i < times.length; i++) if (times[i] - times[i - 1] <= GAP) out.push([times[i - 1], times[i]]);
  tool.longest = Math.max(tool.longest, longest(out)); for (const s of out) tool.spans.push(s);
}
// wall-clock hours: parallel sessions only count once
function wallHours(sp) {
  sp.sort((a, b) => a[0] - b[0]);
  let ms = 0, cs = -1, ce = -1;
  for (const [a, b] of sp) {
    if (a > ce) { if (ce > cs) ms += ce - cs; cs = a; ce = b; } else ce = Math.max(ce, b);
  }
  if (ce > cs) ms += ce - cs;
  return ms / 36e5;
}

function newTool() { return { bill: { usd: 0, blind: 0 }, sessions: new Set(), messages: 0, tokens: 0, models: {}, days: new Set(), spans: [], byHour: Array(24).fill(0), tools: 0, longest: 0, kinds: [0, 0, 0], day: Array(366).fill(0) }; }
const claude = newTool(), codex = newTool();

// ---- Claude Code: ~/.claude/projects/**/<session>.jsonl
const seen = new Set();
for (const f of claudeFiles) {
  const times = [];
  await lines(f, (d) => {
    const t = Date.parse(d.timestamp);
    if (!(t >= yearStart && t < yearEnd)) return;
    times.push(t);
    const m = d.message;
    if (d.type !== 'assistant' || !m || !m.usage) return;
    if (Array.isArray(m.content)) for (const c of m.content) if (c.type === 'tool_use' && !seen.has(c.id)) { seen.add(c.id); claude.tools++; }
    const id = m.id || d.uuid;
    if (seen.has(id)) return; // one API message can appear on several lines
    seen.add(id);
    const u = m.usage;
    claude.messages++;
    const k = [(u.input_tokens || 0) + (u.cache_creation_input_tokens || 0), u.output_tokens || 0, u.cache_read_input_tokens || 0], sum = k[0] + k[1] + k[2];
    claude.tokens += sum; claude.day[dayIndex(t)] += sum; k.forEach((n, i) => { claude.kinds[i] += n; });
    const hour = u.cache_creation?.ephemeral_1h_input_tokens || 0; if (sum) addCost(claude.bill, m.model, [u.input_tokens || 0, (u.cache_creation_input_tokens || 0) - hour, hour, k[2], k[1]]);
    if (m.model && !m.model.startsWith('<')) claude.models[m.model] = (claude.models[m.model] || 0) + 1;
    if (d.sessionId) claude.sessions.add(d.sessionId);
    claude.days.add(dayIndex(t));
    claude.byHour[new Date(t).getHours()]++;
  });
  spans(times, claude);
}

// ---- Codex: ~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl
for (const f of codexFiles) {
  const times = [];
  let tokens = 0, inYear = false, model = null, use = null, said = 0;
  await lines(f, (d) => {
    const t = Date.parse(d.timestamp);
    if (!(t >= yearStart && t < yearEnd)) return;
    inYear = true;
    times.push(t);
    const p = d.payload || {};
    if (d.type === 'turn_context' && p.model) model = p.model;
    if (d.type === 'event_msg' && p.type === 'token_count' && p.info?.total_token_usage) {
      const now = p.info.total_token_usage.total_tokens || 0;
      if (now > tokens) { codex.day[dayIndex(t)] += now - tokens; tokens = now;
        const a = use || {}, b = use = p.info.total_token_usage, more = (f) => Math.max(0, (b[f] || 0) - (a[f] || 0)), c = more('cached_input_tokens'); addCost(codex.bill, model, [Math.max(0, more('input_tokens') - c), 0, 0, c, more('output_tokens')]); }
    }
    if (d.type === 'response_item' && /_call$/.test(p.type)) codex.tools++;
    if (d.type === 'response_item' && p.type === 'message' && p.role === 'assistant') { said++; codex.messages++; codex.byHour[new Date(t).getHours()]++; }
    codex.days.add(dayIndex(t));
  });
  if (!inYear) continue;
  codex.sessions.add(f);
  codex.tokens += tokens;
  if (use) { const c = use.cached_input_tokens || 0; [(use.input_tokens || 0) - c, use.output_tokens || 0, c].forEach((n, i) => { codex.kinds[i] += n; }); }
  if (model) codex.models[model] = (codex.models[model] || 0) + said;
  spans(times, codex);
}

if (!JSON_OUT && process.stderr.isTTY) process.stderr.write('\n');
const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
const byHour = claude.byHour.map((n, i) => n + codex.byHour[i]);
const days = new Set([...claude.days, ...codex.days]);
const bits = new Uint8Array(47);
for (const d of days) if (d >= 0 && d < 372) bits[d >> 3] |= 1 << (d & 7);

const pack = (x) => ({ h: Math.round(wallHours(x.spans)), s: x.sessions.size, m: x.messages, t: x.tokens, d: x.days.size, mod: top(x.models), usd: total(x.bill, x.tokens), u: x.tools, l: Math.round(x.longest * 10), k: x.kinds, ms: topModels(x.models), pk: Math.max(...x.day), dt: x.tokens ? packDays(x.day) : '' });
const mxh = Math.max(1, ...byHour);
const data = { v: 1, y: YEAR, c: pack(claude), x: pack(codex), hr: byHour.indexOf(Math.max(...byHour)), bh: byHour.map((n) => Math.round((9 * n) / mxh)).join(''), ad: Buffer.from(bits).toString('base64url') };
const enc = Buffer.from(JSON.stringify(data)).toString('base64url');
if (JSON_OUT) { console.log(JSON.stringify({ ai: enc })); process.exit(0); }
const url = `${SITE}/${login}?ai=${enc}`;

const fmt = (n) => n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n.toLocaleString('en-US');
console.log(`\nYour ${YEAR} with AI (read from this computer only)\n`);
console.log(`  Claude Code  ${data.c.h} h · ${data.c.s} sessions · ${fmt(data.c.m)} replies · ${fmt(data.c.t)} tokens · ${data.c.mod || '-'}`);
console.log(`  Codex        ${data.x.h} h · ${data.x.s} sessions · ${fmt(data.x.m)} replies · ${fmt(data.x.t)} tokens · ${data.x.mod || '-'}`);
const usd = [data.c, data.x].some((x) => x.t && !x.usd) ? 0 : data.c.usd + data.x.usd; if (usd) console.log(`  At API prices  $${usd.toLocaleString('en-US')}`);
console.log(`  Busiest hour ${String(data.hr).padStart(2, '0')}:00 · ${days.size} days with AI\n`);
console.log('Only these totals go in the link. Your card:\n');
console.log('  ' + url + '\n');
if (!args.includes('--no-open')) { try { process.platform === 'win32' ? execFileSync('rundll32', ['url.dll,FileProtocolHandler', url]) : execFileSync(process.platform === 'darwin' ? 'open' : 'xdg-open', [url]); } catch {} }

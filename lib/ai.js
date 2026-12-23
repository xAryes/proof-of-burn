import { cleanExtra, cleanModel } from './burn.mjs';

// AI stats: decoded from the ?ai= link made by `bin/ai-year.mjs` (totals only),
// plus commits signed "Co-Authored-By: Claude" counted through GitHub search.

export function decodeAi(raw, year) {
  if (!raw || typeof raw !== 'string' || raw.length > 6000) return null;
  try {
    const d = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (d.v !== 1 || d.y !== year) return null;
    const tool = (x) => ({
      h: Math.max(0, Math.min(8784, Math.round(+x?.h || 0))),
      s: Math.max(0, Math.round(+x?.s || 0)),
      m: Math.max(0, Math.round(+x?.m || 0)),
      t: Math.max(0, Math.round(+x?.t || 0)),
      d: Math.max(0, Math.min(366, Math.round(+x?.d || 0))),
      mod: typeof x?.mod === 'string' ? cleanModel(x.mod) : null,
      ...cleanExtra(x),
    });
    const days = [];
    const bits = Buffer.from(String(d.ad || ''), 'base64url');
    for (let i = 0; i < Math.min(bits.length * 8, 372); i++) if (bits[i >> 3] & (1 << (i & 7))) days.push(i);
    const bh = typeof d.bh === 'string' && /^[0-9]{24}$/.test(d.bh) ? d.bh : '';
    return { c: tool(d.c), x: tool(d.x), hr: Math.max(0, Math.min(23, Math.round(+d.hr || 0))), bh, days, raw };
  } catch {
    return null;
  }
}

// search is tightly rate-limited by GitHub: keep good answers for a day, never keep failures
const memo = new Map();
const DAY = 864e5;

export async function aiCommits(login, year) {
  const key = `${login.toLowerCase()}:${year}`;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.t < DAY) return hit.v;
  const v = await searchCounts(login, year);
  if (!v) return hit ? hit.v : null;
  // counts only grow during a year; never replace a higher answer with a lower one
  const keep = hit ? Object.fromEntries(Object.keys(v).map((k) => [k, v[k] == null ? hit.v[k] : Math.max(v[k], hit.v[k] ?? 0)])) : v;
  memo.set(key, { v: keep, t: Date.now() });
  return keep;
}

async function searchCounts(login, year) {
  const headers = { 'User-Agent': 'proof-of-burn', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const q = async (kind, extra) => {
    const when = `${year}-01-01..${year}-12-31`;
    const url = `https://api.github.com/search/${kind}?per_page=1&q=${encodeURIComponent(`author:${login} ${kind === 'commits' ? 'committer-date' : 'created'}:${when} ${extra}`)}`;
    const res = await fetch(url, { headers, cache: 'no-store' });
    if (!res.ok) return null;
    const j = await res.json();
    if (j.incomplete_results) return null; // GitHub gave up early; the count would be too low
    return j.total_count ?? null;
  };
  try {
    // commits, commits signed by Claude, pull requests opened and merged. Each can be missing
    const [all, claude, prs, merged] = await Promise.all([q('commits', ''), q('commits', '"Co-Authored-By: Claude"'), q('issues', 'type:pr'), q('issues', 'type:pr is:merged')]);
    if (all == null && prs == null) return null;
    return { all, claude, prs, merged };
  } catch {
    return null;
  }
}

export const prettyModel = (m) => {
  if (!m) return null;
  const c = m.match(/claude-(opus|sonnet|haiku|fable)-(\d+)(?:-(\d{1,2})(?!\d))?/i);
  if (c) return `${c[1][0].toUpperCase()}${c[1].slice(1)} ${c[2]}${c[3] ? `.${c[3]}` : ''}`;
  const g = m.match(/^gpt-([\d.]+)(.*)$/i);
  if (g) return `GPT-${g[1]}${g[2] ? g[2].replace(/-/g, ' ') : ''}`;
  return m;
};

const cut = (v) => (v < 99.95 ? v.toFixed(1).replace('.0', '') : String(Math.round(v)));
export const big = (n) => n >= 1e9 ? `${cut(n / 1e9)}B` : n >= 1e6 ? `${cut(n / 1e6)}M` : n >= 1e3 ? `${cut(n / 1e3)}K` : String(n);

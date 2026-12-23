// The optional part of the AI totals: one letter per day for the tokens, and a few counts. Used by the page, the command and the server.
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
// tokens per day, 0 to 63 on a square-root scale of the biggest day: the shape of the year in 366 letters
export const packDays = (day) => { const mx = Math.max(1, ...day); return day.map((n) => ABC[n ? Math.max(1, Math.round(63 * Math.sqrt(n / mx))) : 0]).join(''); };
export const unpackDays = (s, peak) => [...s].map((c) => Math.round(peak * (ABC.indexOf(c) / 63) ** 2));

const whole = (v, max = 1e15) => Math.max(0, Math.min(max, Math.round(+v || 0)));
export const cleanModel = (m) => (typeof m === 'string' ? m.slice(0, 40).replace(/[^\w.\- ]/g, '') : '');
export const EXTRA = { u: 0, l: 0, usd: 0, k: [0, 0, 0], ms: [], dt: '', pk: 0 };
// usd: what it would cost at API prices, 0 when unknown. u: tools used by the agents. l: longest session, in tenths of an hour. k: tokens read, written, read again from the cache.
// ms: the most used models, with their replies. dt, pk: tokens per day, and the biggest day
export const cleanExtra = (x) => ({
  usd: whole(x?.usd, 1e9), u: whole(x?.u), l: whole(x?.l, 87840), k: [0, 1, 2].map((i) => whole(x?.k?.[i])), pk: whole(x?.pk),
  ms: (Array.isArray(x?.ms) ? x.ms : []).slice(0, 4).map((m) => [cleanModel(m?.[0]), whole(m?.[1])]).filter((m) => m[0] && m[1]),
  dt: typeof x?.dt === 'string' && /^[\w-]{365,366}$/.test(x.dt) ? x.dt : '',
});
export const topModels = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 4);
// the longest one session was active, pauses over 30 minutes left out
export const longest = (spans) => spans.reduce((a, [s, e]) => a + e - s, 0) / 36e5;

// Made-up developers, for pictures that show several cards at once: every card has its own person, photo and year.
// Nobody here is real. The logins did not exist on GitHub on 22 Dec 2026; the photos are museum objects redrawn by render/people_print.py.
import { MONTHS } from './drawCard';

// login, name, photo, how they work, contributions, Claude tokens, Codex tokens, tokens per hour, models, busiest hour
const M = 1e6, G = 1e9;
const PEOPLE = [
  ['palomadotexe', 'Paloma', 'tulip', 'steady', 3412, 9.4 * G, 0, 41, 'claude-opus-5-6', null, 10],
  ['kenjipushes', 'Kenji', 'helmet', 'night', 5871, 21.7 * G, 4.1 * G, 58, 'claude-opus-5-6', 'gpt-6.3', 1],
  ['miraships-it', 'Mira', 'youth', 'sprints', 2204, 6.2 * G, 380 * M, 37, 'claude-sonnet-5-6', 'gpt-6.3', 15],
  ['nilsonmain', 'Nils', 'camel', 'weekend', 948, 1.3 * G, 0, 29, 'claude-sonnet-5-6', null, 21],
  ['yukiforcepush', 'Yuki', 'horse', 'rising', 7316, 34.8 * G, 1.9 * G, 63, 'claude-fable-5-2', 'gpt-6.3', 23],
  ['tomasrebases', 'Tomas', 'cat', 'early', 1657, 720 * M, 2.6 * G, 33, 'claude-haiku-5-5', 'gpt-6.3', 16],
  ['zoebuildsat3', 'Zoe', 'falcon', 'night', 4489, 15.1 * G, 0, 47, 'claude-opus-5-6', null, 3],
  ['ravi-no-tests', 'Ravi', 'bull', 'sprints', 6038, 18.9 * G, 7.7 * G, 55, 'claude-opus-5-6', 'gpt-6.3', 14],
  ['freyasegfault', 'Freya', 'lion', 'steady', 2781, 4.4 * G, 0, 35, 'claude-sonnet-5-6', null, 9],
  ['leonmerges', 'Leon', 'elephant', 'rising', 1290, 11.6 * G, 210 * M, 52, 'claude-opus-5-6', 'gpt-6.3', 17],
  ['inescompiles', 'Ines', 'marble', 'early', 3967, 860 * M, 0, 24, 'claude-haiku-5-5', null, 8],
  ['omarhotfix', 'Omar', 'morion', 'weekend', 1816, 2.9 * G, 5.3 * G, 44, 'claude-sonnet-5-6', 'gpt-6.3', 20],
  ['adacommits24', 'Ada', 'rabbit', 'steady', 8154, 27.3 * G, 0, 61, 'claude-fable-5-2', null, 11],
];
const WAYS = {
  steady: (i, wd) => (wd > 0 && wd < 6 ? 1 : 0.12),
  night: (i, wd) => 0.7 + 0.5 * Math.sin(i / 9) + (wd === 0 ? 0.4 : 0),
  sprints: (i, wd) => (Math.sin(i / 11) > 0.1 ? 1.6 : 0.08) * (wd % 6 ? 1 : 0.4),
  weekend: (i, wd) => (wd % 6 ? 0.1 : 1.8),
  rising: (i, wd) => ((i / 200) ** 2) * (wd % 6 ? 1 : 0.5),
  early: (i, wd) => Math.max(0.06, 1.5 - i / 170) * (wd % 6 ? 1 : 0.35),
};
const DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// everything on a card is worked out from the days, so the numbers agree with each other
export function makePeople({ year, days: { length }, firstWeekday, days }) {
  const last = days.reduce((a, n, i) => (n ? i : a), 0), start = Date.UTC(year, 0, 1);
  return PEOPLE.map(([login, name, photo, way, want, ct, xt, rate, cm, xm, hr], k) => {
    const r = random(k * 977 + 31), raw = Array.from({ length }, (_, i) => {
      if (i > last) return 0;
      const v = WAYS[way](i, (i + firstWeekday) % 7);
      return r() < 0.2 + 0.25 * (v < 0.5) ? 0 : v * (0.15 + 1.9 * r() ** 2.4 + (r() < 0.02 ? 3 : 0));
    });
    const f = want / raw.reduce((a, b) => a + b, 0), mine = raw.map((n) => Math.round(n * f));
    const best = Math.max(...mine), d = new Date(start + mine.indexOf(best) * 864e5), months = Array(12).fill(0), week = Array(7).fill(0);
    let run = 0, streak = 0;
    mine.forEach((n, i) => { months[new Date(start + i * 864e5).getUTCMonth()] += n; week[(i + firstWeekday) % 7] += n; run = n ? run + 1 : 0; streak = Math.max(streak, run); });
    const agent = (t, mod) => { const h = Math.round(t / (rate * M)); return { t, h, s: Math.round(h * (0.7 + r() * 0.5)), m: Math.round(h * (150 + r() * 90)), d: 0, mod: t ? mod : null }; };
    const from = Math.round(length * (0.1 + 0.35 * r()));
    return {
      login, name, avatar: `/people/${photo}.png`, year, firstWeekday, days: mine, months, best, streak, bestLabel: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`,
      total: mine.reduce((a, b) => a + b, 0), active: mine.filter(Boolean).length, topMonth: MONTHS[months.indexOf(Math.max(...months))], topDay: DAYS[week.indexOf(Math.max(...week))], coauth: null,
      ai: { c: agent(ct, cm), x: agent(xt, xm), hr, days: mine.flatMap((n, i) => (n && i > from && r() < 0.85 ? [i] : [])),
        bh: Array.from({ length: 24 }, (_, h) => { const o = Math.min(Math.abs(h - hr), 24 - Math.abs(h - hr)); return o ? Math.max(0, Math.min(8, Math.round(8.4 * Math.exp(-((o / 5.5) ** 2)) - r() * 2.2))) : 9; }).join('') },
    };
  });
}

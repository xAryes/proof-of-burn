// Public GitHub data, no token needed: the contribution calendar GitHub serves
// for every profile, plus the public profile for the display name.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
import { aiCommits } from './ai';

const VALID = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

// the year on the card: this one, and in January still the one that just ended
export const cardYear = (now = new Date()) => Number(process.env.CARD_YEAR) || now.getUTCFullYear() - (now.getUTCMonth() === 0 ? 1 : 0);

export function validLogin(login) {
  return typeof login === 'string' && VALID.test(login);
}

async function calendar(login, year) {
  const url = `https://github.com/users/${login}/contributions?from=${year}-01-01&to=${year}-12-31`;
  // GitHub is sometimes slow on big calendars: three tries, then an error (never a "not found")
  let res = null, why = '';
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, 400 * i));
    try {
      res = await fetch(url, {
        headers: { 'User-Agent': 'proof-of-burn', Accept: 'text/html' },
        next: { revalidate: 3600 }, signal: AbortSignal.timeout(9000),
      });
    } catch (e) { res = null; why = e.name; continue; }
    if (res.status === 404) return null;
    if (res.ok) break;
    why = `status ${res.status}`;
  }
  if (!res?.ok) throw new Error(`GitHub did not answer (${why})`);
  const html = await res.text();

  // id -> date, and tooltip (for=id) -> count
  const dates = {};
  for (const m of html.matchAll(/<td[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*id="([^"]+)"[^>]*>/g)) dates[m[2]] = m[1];
  for (const m of html.matchAll(/<td[^>]*id="([^"]+)"[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g)) dates[m[1]] = m[2];
  const counts = {};
  for (const m of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>\s*([^<]*)/g)) {
    const date = dates[m[1]];
    if (!date) continue;
    const n = /^No contributions/i.test(m[2]) ? 0 : parseInt(m[2].replace(/,/g, ''), 10);
    if (!Number.isNaN(n)) counts[date] = n;
  }
  const totalMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+\d{4}/i);
  return { counts, total: totalMatch ? parseInt(totalMatch[1].replace(/,/g, ''), 10) : null };
}

async function profile(login) {
  const headers = { 'User-Agent': 'proof-of-burn', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  try {
    const res = await fetch(`https://api.github.com/users/${login}`, { headers, next: { revalidate: 86400 } });
    if (res.status === 404) return { missing: true };
    if (!res.ok) return {};
    const u = await res.json();
    return { login: u.login, name: u.name, avatar: u.avatar_url };
  } catch {
    return {};
  }
}

export async function getCard(rawLogin, year = cardYear()) {
  if (!validLogin(rawLogin)) return null;
  const [cal, prof, coauth] = await Promise.all([calendar(rawLogin, year), profile(rawLogin), aiCommits(rawLogin, year)]);
  if (!cal || prof.missing) return null;

  // one entry per calendar day of the year, Jan 1 -> Dec 31
  const days = [];
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year, 11, 31);
  for (let t = start; t <= end; t += 864e5) {
    const d = new Date(t).toISOString().slice(0, 10);
    days.push(cal.counts[d] ?? 0);
  }
  const total = cal.total ?? days.reduce((a, b) => a + b, 0);

  let best = 0, bestI = 0, run = 0, streak = 0, active = 0;
  const months = Array(12).fill(0);
  const weekdays = Array(7).fill(0);
  days.forEach((n, i) => {
    const dt = new Date(start + i * 864e5);
    months[dt.getUTCMonth()] += n;
    weekdays[dt.getUTCDay()] += n;
    if (n > best) { best = n; bestI = i; }
    if (n) active++;
    run = n ? run + 1 : 0;
    streak = Math.max(streak, run);
  });
  const bestDate = new Date(start + bestI * 864e5);
  const topMonth = months.indexOf(Math.max(...months));
  const topDay = weekdays.indexOf(Math.max(...weekdays));

  return {
    login: prof.login || rawLogin,
    name: prof.name || prof.login || rawLogin,
    avatar: prof.avatar || `https://avatars.githubusercontent.com/${rawLogin}`,
    year,
    total,
    days,
    firstWeekday: new Date(start).getUTCDay(),
    best,
    bestLabel: best ? `${bestDate.getUTCDate()} ${MONTHS[bestDate.getUTCMonth()]}` : '—',
    streak,
    active,
    topMonth: total ? MONTHS[topMonth] : '—',
    topDay: total ? DAYS[topDay] : '—',
    months,
    coauth, // { all, claude } commits GitHub search can see, or null
  };
}

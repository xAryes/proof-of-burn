// Posters of a year on GitHub, 2160x2700: six about the numbers, then the cards and the glass.   npm run posters -- <github-login or full card link> [folder]
// Needs the site running (npm start). Four of the six need the AI year in the link.
import { launch } from './chrome.mjs';
import fs from 'node:fs';
const [who, out = 'posters'] = process.argv.slice(2);
if (!who) { console.error('Usage: npm run posters -- <github-login or card link> [folder]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage();
  p.on('pageerror', (e) => console.error(e.message));
  await p.goto(/^https?:/.test(who) ? who : `http://localhost:3950/${who}`, { waitUntil: 'networkidle0', timeout: 45000 });
  await p.waitForFunction(() => window.commitId?.posters, { timeout: 20000 });
  const fixed = process.env.CARD ? JSON.parse(process.env.CARD) : {}; // pin some numbers, to match a film made earlier
  for (const set of (process.env.SET || 'posters,series,more').split(',')) {
    const names = await p.evaluate(async (s, o) => { const { days, best } = window.commitId.card; o.days = days.map((n, i) => (i > (o.last ?? 999) ? 0 : o.best && n === best ? o.best : n)); if (o.last) o.active = o.days.filter(Boolean).length; window.made = await window.commitId[s](o); return Object.keys(window.made); }, set, fixed);
    for (const n of names) fs.writeFileSync(`${out}/${n}.png`, Buffer.from(await p.evaluate((k) => window.made[k].toDataURL('image/png').split(',')[1], n), 'base64'));
    console.log(`Saved in ${out}: ${names.join(', ')}`);
  }
} finally { await b.close(); }

// Still pictures of a card and of the site around it.
//   npm run stills -- <github-login or full card link> [folder]
// Needs the site running (npm start).
import { launch } from './chrome.mjs';
import fs from 'node:fs';
const [who, out = 'stills'] = process.argv.slice(2);
if (!who) { console.error('Usage: npm run stills -- <github-login or card link> [folder]'); process.exit(1); }
const url = /^https?:/.test(who) ? who : `http://localhost:3950/${who}`;
fs.mkdirSync(out, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const open = async (u, w, h) => {
    await p.setViewport({ width: w, height: h, deviceScaleFactor: 2 });
    await p.goto(u, { waitUntil: 'networkidle0', timeout: 45000 });
    await p.waitForSelector('.card3d canvas', { timeout: 20000 });
    await p.mouse.move(w * 0.76, h * 0.37, { steps: 5 }); await wait(1800); // the angle that puts the light on the photo, off the numbers
  };
  const shot = (name) => p.screenshot({ path: `${out}/${name}.png` });
  await open(url, 1440, 900); await shot('site-card');
  await (await p.$$('xpath/.//button[contains(., "Flip")]'))[0].click(); await wait(2200); await shot('site-card-back');
  const all = await p.evaluate(async () => {
    const s = await window.commitId.stills();
    return Object.fromEntries(Object.entries(s).map(([k, c]) => [k, c.toDataURL('image/png').split(',')[1]]));
  });
  for (const [k, d] of Object.entries(all)) fs.writeFileSync(`${out}/${k}.png`, Buffer.from(d, 'base64'));
  await open(url, 390, 844); await shot('site-phone');
  await open(new URL('/', url).href, 1440, 900); await shot('site-home');
  console.log(`Saved in ${out}: ${fs.readdirSync(out).filter((f) => f.endsWith('.png')).join(', ')}`);
} finally { await b.close(); }

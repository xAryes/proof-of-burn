// Click "Post on X" like a person would, wait for the story video, save it. Usage:
//   node scripts/story.mjs <card-url> <out.mp4>
import { launch } from './chrome.mjs';
import fs from 'node:fs';
const [,, url, out] = process.argv;
const b = await launch();
const p = await b.newPage();
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.setViewport({ width: 1440, height: 900 });
await p.goto(url, { waitUntil: 'networkidle0' });
const t0 = Date.now();
const [btn] = await p.$$('xpath/.//button[contains(., "Post on X")]');
await btn.click();
await p.waitForSelector('.preview video', { timeout: 90000 });
console.log('video ready after', (Date.now() - t0) / 1000, 's');
const b64 = await p.evaluate(async () => {
  const v = document.querySelector('.preview video');
  const blob = await (await fetch(v.src)).blob();
  return await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(blob); });
});
fs.writeFileSync(out, Buffer.from(b64, 'base64'));
await b.close();

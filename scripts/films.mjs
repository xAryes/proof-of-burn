// Short films of flat cards.   npm run films -- <github-login or full card link> [folder] [wheel|wall|deal|closeups]
// Needs the site running (npm start) and ffmpeg. FRAMES=60,200 saves those frames as pictures instead.
import { launch } from './chrome.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
const [who, out = 'film', one] = process.argv.slice(2);
if (!who) { console.error('Usage: npm run films -- <github-login or card link> [folder] [wheel|wall|deal|closeups]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const b = await launch(), fixed = process.env.CARD ? JSON.parse(process.env.CARD) : {};
try {
  for (const name of one ? [one] : ['wheel', 'wall', 'deal', 'closeups']) {
    const p = await b.newPage(); p.on('pageerror', (e) => console.error(e.message));
    await p.goto(/^https?:/.test(who) ? who : `http://localhost:3950/${who}`, { waitUntil: 'networkidle0', timeout: 45000 });
    await p.waitForFunction(() => window.commitId?.film, { timeout: 20000 });
    const total = await p.evaluate(async (n, o) => { const { days, best } = window.commitId.card; if (o.best) o.days = days.map((d) => (d === best ? o.best : d)); window.film = await window.commitId.film(n, o); return window.film.frames; }, name, fixed);
    const shot = async (i) => Buffer.from(await p.evaluate((k) => window.film.draw(k).toDataURL('image/jpeg', 0.97).split(',')[1], i), 'base64');
    if (process.env.FRAMES) for (const i of process.env.FRAMES.split(',')) fs.writeFileSync(`${out}/${name}-${String(i).padStart(3, '0')}.jpg`, await shot(+i));
    else {
      const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '60', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-movflags', '+faststart', `${out}/${name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
      const closed = once(ff, 'close');
      for (let i = 0; i < total; i++) if (!ff.stdin.write(await shot(i))) await once(ff.stdin, 'drain');
      ff.stdin.end(); if ((await closed)[0]) throw new Error('ffmpeg failed');
    }
    console.log(`Saved ${name} in ${out}`); await p.close();
  }
} finally { await b.close(); }

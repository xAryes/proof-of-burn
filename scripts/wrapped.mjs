// The Wrapped as files: a video and a picture of each scene, for every kind.
//   npm run wrapped -- <github-login or full card link> [folder] [code|year|hours|tokens]
// Needs the site running (npm start). STILLS=1 skips the videos. SONG=song.mp3 puts your song under it, START=42.5 picks the second it starts.
import { launch } from './chrome.mjs';
import fs from 'node:fs';
const [who, out = 'wrapped', one] = process.argv.slice(2);
if (!who) { console.error('Usage: npm run wrapped -- <github-login or card link> [folder] [code|year|hours|tokens]'); process.exit(1); }
const fixed = process.env.CARD ? JSON.parse(process.env.CARD) : {}; // pin some numbers, to match a film made earlier
const music = process.env.SONG ? { data: fs.readFileSync(process.env.SONG).toString('base64'), start: process.env.START ? Number(process.env.START) : null } : null;
fs.mkdirSync(out, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.error(e.message));
  await p.goto(/^https?:/.test(who) ? who : `http://localhost:3950/${who}`, { waitUntil: 'load', timeout: 45000 });
  await p.waitForFunction(() => window.commitId?.wrapped, { timeout: 20000 });
  const kinds = one ? [one] : await p.evaluate(() => window.commitId.kinds());
  for (const kind of kinds) {
    const { stills, video, song } = await p.evaluate((k, v, o, m) => window.commitId.wrapped(k, v, o, m), kind, !process.env.STILLS, fixed, music);
    stills.forEach((s, i) => fs.writeFileSync(`${out}/${kind}-${i + 1}.png`, Buffer.from(s.split(',')[1], 'base64')));
    if (video) fs.writeFileSync(`${out}/${kind}.${video.ext}`, Buffer.from(video.data.split(',')[1], 'base64'));
    console.log(`Saved ${kind} in ${out}${song ? `, ${song.bpm.toFixed(1)} beats a minute, from ${song.start.toFixed(2)} s` : ''}`);
  }
} finally { await b.close(); }

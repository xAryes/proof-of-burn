// Saves the flat textures for the Blender scene.
//   node render/faces.mjs <card-url> <outdir> [scale] [crew]     crew: this card in 00, the 13 made-up people in 01 to 13
import { launch } from '../scripts/chrome.mjs';
import fs from 'node:fs';
const [url, out, scale = '3', crew] = process.argv.slice(2);
const pin = process.env.CARD ? JSON.parse(process.env.CARD) : {};
const WORDS = JSON.parse(fs.readFileSync(new URL('./words.json', import.meta.url), 'utf8'));
const long = (n) => (n >= 1e9 ? `${Math.round(n / 1e9)} billion` : n >= 1e6 ? `${Math.round(n / 1e6)} million` : n.toLocaleString('en-US'));
pin.line = 'Make yours: github.com/xAryes/proof-of-burn'; // the last line of every film, so whoever sees one can find this
const b = await launch();
try {
  const p = await b.newPage();
  await p.goto(url, { waitUntil: 'load', timeout: 30000 });
  await p.waitForFunction(() => window.commitId && (window.commitId.card.ai || !location.search.includes('ai=')), { timeout: 15000 });
  for (let who = 0; who < (crew ? 14 : 1); who++) {
    const dir = crew ? `${out}/${String(who).padStart(2, '0')}` : out; fs.mkdirSync(dir, { recursive: true });
    const all = await p.evaluate(async (s, who, o) => {
      const { days, best } = window.commitId.card; o.days = days.map((d, i) => (i > (o.last ?? 999) ? 0 : o.best && d === best ? o.best : d));
      if (o.last) o.active = o.days.filter(Boolean).length;
      return Object.fromEntries(Object.entries(await window.commitId.faces(s, who, o)).map(([k, c]) => [k, c.toDataURL('image/png').split(',')[1]]));
    }, who ? Math.min(2, +scale) : +scale, who, pin);
    for (const [k, d] of Object.entries(all)) if (k !== 'title' || !who) fs.writeFileSync(`${dir}/${k}.png`, Buffer.from(d, 'base64'));
  }
  if (crew) {
    const card = { ...(await p.evaluate(() => { const { total, streak, ai } = window.commitId.card; return { total, streak, t: ai ? ai.c.t + ai.x.t : 0, h: ai ? ai.c.h + ai.x.h : 0 }; })), ...pin };
    const say = { total: card.total.toLocaleString('en-US'), streak: card.streak, tokens: long(card.t), hours: card.h.toLocaleString('en-US') };
    for (const [film, words] of Object.entries(WORDS)) {
      fs.mkdirSync(`${out}/words/${film}`, { recursive: true });
      for (const [n, w] of words.entries()) fs.writeFileSync(`${out}/words/${film}/${n}.png`, Buffer.from((await p.evaluate(async (t) => (await window.commitId.word(t)).toDataURL('image/png'), w.text.replace(/\{(\w+)\}/g, (_, k) => say[k]))).split(',')[1], 'base64'));
    }
  }
} finally { await b.close(); }

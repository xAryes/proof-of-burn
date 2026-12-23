// Pictures to share, 4:5. Two families: the two cards, too close to fit; and light behind ribbed glass.
import { FONTS, big, ghMark, loadAvatar, text } from './drawCard';
import { makeBackdrop } from './backdrop';
import { makeFaces } from './stills';
import { makePeople } from './people';

export const W = 2160, H = 2700, RATIO = 0.63, RIB = H / 32;
export const BLACK = '#050506', WHITE = '#f4f3ef', PAPER = '#e9e8e3', BLUE = '#1c3fdc';
export const blank = (bg, w = W, h = H) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  return [c, g];
};
const rad = (d) => (d * Math.PI) / 180;
// a card lying at an angle, with the shadow it throws on what is under it
export const lay = (g, face, x, y, w, deg, shade = 0.8) => {
  g.save(); g.translate(x, y); g.rotate(rad(deg));
  if (shade) { g.shadowColor = `rgba(0,0,0,${shade})`; g.shadowBlur = 110; g.shadowOffsetY = 46; }
  g.drawImage(face, -w / 2, (-w * RATIO) / 2, w, w * RATIO); g.restore();
};

// the light, in this picture's own place in time
export function light(g, t, { gain = 1, dark = 0 } = {}) {
  const b = makeBackdrop(W, H); b.draw(t, 0, 0.7);
  g.save(); g.filter = `contrast(1.35) brightness(${gain})`; g.drawImage(b.canvas, 0, 0); g.restore(); b.dispose();
  if (dark) { g.fillStyle = `rgba(5,5,6,${dark})`; g.fillRect(0, 0, W, H); }
}
// what is behind the glass from x0 to x1: every rib is a lens
export function refract(g, src, x0, x1, { power = 2.2, blur = 8, edge = 0.5, ribs = true } = {}) {
  const w = src.width, h = src.height, [soft, b] = blank(null, w, h); b.filter = `blur(${blur}px)`; b.drawImage(src, 0, 0);
  for (let x = Math.max(0, Math.round(x0)); x < Math.min(w, x1); x++) {
    const i = Math.floor(x / RIB), u = x / RIB - i - 0.5, from = (i + 0.5 + u * power + 30 * u ** 5) * RIB;
    g.globalAlpha = 1 - edge * Math.abs(u * 2) ** 2.5;
    if (from >= 0 && from < w - 1) g.drawImage(soft, from, 0, 1, h, x, 0, 1, h);
    g.globalAlpha = 1;
    if (ribs) { const s = u > 0.44 ? 0.1 : u < -0.46 ? 0.07 : 0; if (s) { g.fillStyle = `rgba(255,255,255,${s})`; g.fillRect(x, 0, 1, h); } }
  }
}

// this card and 13 made-up ones, small: whenever there are several cards, each has its own person
export async function makeCast(card) {
  const cast = []; for (const p of [card, ...makePeople(card)]) { const f = await makeFaces(p, 0.85); cast.push([f.front, f.back]); }
  return cast;
}
// the wall: neighbours are never the same person, and this card sits at q, r = 0
export const wallFace = (cast, q, r) => { const n = cast.length - 1; return q || r ? cast[((((q + r * 5) % n) + n) % n) + 1][(q + r) & 1] : cast[0][0]; };

export async function makeSeries(card) {
  const cast = await makeCast(card), other = await makeFaces(makePeople(card)[4], 2), third = await makeFaces(makePeople(card)[1], 2);
  const { front, back } = await makeFaces(card, 2), img = await loadAvatar(card.avatar), out = {};
  const make = (name, bg, fn) => { const [c, g] = blank(bg); fn(g); out[name] = c; };

  // --- the cards ---
  make('cards-close', BLACK, (g) => { lay(g, other.back, W * 0.6, H * 0.8, 2700, -24); lay(g, front, W * 0.56, H * 0.3, 2700, -24); });
  make('cards-close-blue', BLUE, (g) => { lay(g, other.front, W * 0.36, H * 0.83, 2700, 24, 0.45); lay(g, back, W * 0.46, H * 0.27, 2700, 24, 0.5); });
  make('cards-close-paper', PAPER, (g) => { lay(g, third.front, W * 0.66, H * 0.86, 2700, -24, 0.3); lay(g, back, W * 0.54, H * 0.3, 2700, -24, 0.5); });
  make('cards-fan', BLACK, (g) => {
    // like paint swatches, turning about one corner
    for (let i = 0; i < 7; i++) {
      const w = 2050; g.save(); g.translate(170, H - 420); g.rotate(rad(-88 + i * 13));
      lay(g, i === 6 ? front : cast[i + 1][i % 2], w / 2 - 60, (-w * RATIO) / 2 + 60, w, 0, 0.7); g.restore();
    }
  });
  make('cards-cascade', BLACK, (g) => {
    for (let i = 7; i >= 0; i--) { lay(g, i ? cast[i + 2][i % 2] : front, W * 0.5 + i * 105 - 150, H * 0.66 - i * 265, 1980, -14, 0.75); }
  });
  make('cards-wall', BLACK, (g) => {
    g.translate(W / 2, H / 2); g.rotate(rad(-24));
    const w = 1180, h = w * RATIO, gap = 44;
    for (let r = -4; r <= 4; r++) for (let q = -3; q <= 3; q++) g.drawImage(wallFace(cast, q, r), q * (w + gap) - w / 2 + (r & 1 ? w / 2 : 0), r * (h + gap) - h / 2, w, h);
  });
  make('cards-burn', BLACK, (g) => { lay(g, back, 2790, 800, 5400, -24, 0); });
  make('cards-photo', BLACK, (g) => { lay(g, front, 2834, 1108, 5400, -24, 0); });

  // --- the glass ---
  make('glass-light', BLACK, (g) => light(g, 9.2, { gain: 1.6 }));
  make('glass-blue', BLACK, (g) => {
    light(g, 5.6, { gain: 1.7 });
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#3a5bff'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
  });
  if (card.ai && card.ai.c.t + card.ai.x.t) make('glass-tokens', BLACK, (g) => {
    light(g, 17, { gain: 0.75 });
    // the number, with one pane of glass standing in front of it
    const [m, k] = blank(null), label = big(card.ai.c.t + card.ai.x.t);
    k.font = `700 1000px ${FONTS.sans}`; const size = (1000 * (W - 200)) / (k.measureText(label).width - 50 * (label.length - 1));
    text(k, label, W / 2 - size * 0.025, H / 2 + size * 0.36, { size, weight: 700, color: WHITE, align: 'center', track: -0.05 * size });
    const a = Math.round(9 * RIB), b = Math.round(18 * RIB);
    g.drawImage(m, 0, 0, a, H, 0, 0, a, H); g.drawImage(m, b, 0, W - b, H, b, 0, W - b, H);
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(a, 0, b - a, H);
    refract(g, m, a, b, { power: 2.6, blur: 6, edge: 0.4 });
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(a, 0, 3, H); g.fillRect(b - 3, 0, 3, H);
  });
  make('glass-mark', BLACK, (g) => {
    light(g, 3.4, { gain: 0.6 });
    const [m, k] = blank(null); k.fillStyle = WHITE; ghMark(k, W / 2 - 720, H / 2 - 720, 1440);
    refract(g, m, 0, W, { power: 2.4, blur: 9 });
  });
  make('glass-half', BLACK, (g) => {
    light(g, 9.2, { gain: 0.8 });
    const [m, k] = blank(null); lay(k, front, W * 0.5, H * 0.5, 2120, -24, 0);
    const cut = Math.round(16 * RIB) - RIB * 3;
    g.save(); g.beginPath(); g.rect(0, 0, cut, H); g.clip(); lay(g, front, W * 0.5, H * 0.5, 2120, -24, 0.8); g.restore();
    refract(g, m, cut, W, { power: 2.3, blur: 10, edge: 0.45 });
  });
  make('glass-both', BLACK, (g) => {
    light(g, 14, { gain: 0.8 });
    const [m, k] = blank(null); lay(k, other.back, W * 0.6, H * 0.8, 2700, -24, 0); lay(k, front, W * 0.56, H * 0.3, 2700, -24, 0.6);
    refract(g, m, 0, W, { power: 1.9, blur: 5, edge: 0.55 });
  });
  if (img) make('glass-photo', BLACK, (g) => {
    const [m, k] = blank(null), s = H * 1.02; k.drawImage(img, W / 2 - s / 2, H / 2 - s / 2, s, s);
    refract(g, m, 0, W, { power: 2.0, blur: 4, edge: 0.6 });
  });
  return out;
}

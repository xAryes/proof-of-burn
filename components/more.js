// More pictures to share, 4:5: the cards from closer and in new arrangements, and the glass in colour.
import { FONTS, big, ghMark, loadAvatar, text } from './drawCard';
import { makeFaces } from './stills';
import { makePeople } from './people';
import { W, H, RATIO, RIB, BLACK, WHITE, BLUE, PAPER, blank, lay, light, refract, makeCast, wallFace } from './series';

const EMBER = '#ff5a1f', HOLO = ['#1c3fdc', '#8f7bff', '#ff8fc4', '#ffb27a', '#f6ec9a', '#9af0d0', '#4d7dff'];
const rad = (d) => (d * Math.PI) / 180;
// lay a card so that one point of it (0 to 1 across and down) lands on x, y
const aim = (g, face, px, py, x, y, w, deg, shade = 0) => {
  const dx = (0.5 - px) * w, dy = (0.5 - py) * w * RATIO, a = rad(deg);
  lay(g, face, x + dx * Math.cos(a) - dy * Math.sin(a), y + dx * Math.sin(a) + dy * Math.cos(a), w, deg, shade);
};
// colour the light that is already there
const tint = (g, fill) => { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = fill; g.fillRect(0, 0, W, H); g.restore(); };
const holo = (g) => { const l = g.createLinearGradient(0, H * 0.95, W, H * 0.05); HOLO.forEach((c, i) => l.addColorStop(i / (HOLO.length - 1), c)); return l; };

export async function makeMore(card) {
  const cast = await makeCast(card), { front, back } = await makeFaces(card, 2), img = await loadAvatar(card.avatar), out = {};
  const make = (name, bg, fn) => { const [c, g] = blank(bg); fn(g); out[name] = c; };
  const tokens = card.ai ? card.ai.c.t + card.ai.x.t : 0;

  // --- the cards ---
  make('cards-year', BLACK, (g) => aim(g, front, 0.93, 0.8, W * 0.74, H * 0.42, 6400, -24));
  if (tokens) make('cards-hours', BLACK, (g) => aim(g, back, 0.85, 0.8, W * 0.52, H * 0.52, 4900, -24));
  make('cards-two', BLACK, (g) => {
    [[front, 0], [back, H / 2]].forEach(([f, y]) => {
      g.save(); g.beginPath(); g.rect(0, y, W, H / 2); g.clip(); aim(g, f, f === front ? 0.537 : 0.203, f === front ? 0.33 : 0.455, W / 2, y + H / 4, f === front ? 5400 : 5900, 0); g.restore();
    });
  });
  make('cards-wheel', BLACK, (g) => {
    // every card lies on the one before it, all the way round: drawn in wedges, so there is no first card
    const n = 14, w = 1500, cx = W / 2, cy = H / 2;
    for (let k = 0; k < n; k++) {
      const a = (k * 360) / n, [whole, q] = blank(BLACK); // whole first, cut once: cutting each card leaves hairlines
      for (let j = 0; j < n; j++) {
        const i = (k + n / 2 + 1 + j) % n, d = rad((i * 360) / n);
        lay(q, cast[i][i % 2], cx + Math.cos(d) * (w / 2 + 330), cy + Math.sin(d) * (w / 2 + 330), w, (i * 360) / n, 0.6);
      }
      g.save(); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 3000, rad(a - 180 / n - 0.3), rad(a + 180 / n + 0.3)); g.clip(); g.drawImage(whole, 0, 0); g.restore();
    }
  });
  make('cards-mark', BLACK, (g) => {
    // a wall of cards, seen through GitHub's mark
    const [m, k] = blank(null); k.fillStyle = '#fff'; ghMark(k, W / 2 - 960, H / 2 - 960, 1920);
    const [wall, q] = blank('#2a2c31'), w = 860, h = w * RATIO, gap = 26;
    q.translate(W / 2, H / 2); q.rotate(rad(-24));
    for (let r = -5; r <= 5; r++) for (let c = -4; c <= 4; c++) q.drawImage(c || r ? cast[(((c + r * 5) % 13) + 13) % 13 + 1][0] : front, c * (w + gap) - w / 2 + (r & 1 ? w / 2 : 0), r * (h + gap) - h / 2, w, h);
    k.globalCompositeOperation = 'source-in'; k.drawImage(wall, 0, 0); g.drawImage(m, 0, 0);
  });
  make('people-pile', BLUE, (g) => {
    // everyone thrown on the table, this card last
    for (let i = 0; i < 13; i++) { const h = (k) => (i * k + 0.31) % 1; lay(g, cast[i + 1][i % 2], W / 2 + (h(0.7549) - 0.5) * 1500, H / 2 + (h(0.5698) - 0.5) * 2300, 1500, (h(0.618) - 0.5) * 70, 0.55); }
    lay(g, front, W * 0.5, H * 0.5, 1720, -12, 0.7);
  });
  make('people-ranking', PAPER, (g) => {
    // most contributions first; each card shows its name and number
    const row = [card, ...makePeople(card)].map((p, i) => [p.total, cast[i][0], p]).sort((a, b) => b[0] - a[0]), w = 1800, step = 530, at = Math.max(0, Math.min(row.findIndex((r) => r[2] === card), row.length - 5));
    for (let i = 0; i < 5; i++) lay(g, row[at + i][2] === card ? front : row[at + i][1], W / 2, 60 + i * step + (w * RATIO) / 2, w, 0, 0.35);
  });
  make('people-glass', BLACK, (g) => {
    // the wall, half of it behind ribbed glass
    const [m, k] = blank(BLACK), w = 1500, h = w * RATIO, gap = 50; k.translate(W * 0.4, H / 2); k.rotate(rad(-24));
    for (let r = -4; r <= 4; r++) for (let q = -3; q <= 3; q++) k.drawImage(wallFace(cast, q, r), q * (w + gap) - w / 2 + (r & 1 ? w / 2 : 0), r * (h + gap) - h / 2, w, h);
    const cut = Math.round(RIB * 15); g.drawImage(m, 0, 0); g.fillStyle = BLACK; g.fillRect(cut, 0, W - cut, H); refract(g, m, cut, W, { power: 2.2, blur: 8, edge: 0.5 }); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(cut, 0, 4, H);
  });
  // the words of the 3D film, printed in the gap between two cards
  if (tokens) {
    const crew = makePeople(card), who = (n) => crew.findIndex((p) => p.name === n);
    const words = async (name, label, p, side, [px, py, at = 0], above, w = 2900) => {
      const own = p === card ? { front, back } : await makeFaces(p, 2), pic = await loadAvatar(p.avatar), [, d] = blank(null, 4, 4);
      let bg = BLUE; if (pic && p !== card) { d.drawImage(pic, 0, 0, pic.width * 0.02, pic.height * 0.02, 0, 0, 4, 4); const [r, k, b] = d.getImageData(1, 1, 1, 1).data; bg = `rgb(${r},${k},${b})`; }
      if (name === 'words-tokens') bg = BLACK;
      const [r, k, b] = bg[0] === '#' ? [0, 0, 0] : bg.match(/\d+/g).map(Number), ink = 0.3 * r + 0.59 * k + 0.11 * b > 150 ? BLACK : WHITE;
      make(name, bg, (g) => {
        g.translate(W / 2, H / 2); g.rotate(rad(-24));
        const h = w * RATIO, gap = 185;
        lay(g, cast[who(above) + 1][side === 'front' ? 1 : 0], 260, -gap - 60 - h / 2, w, 0, 0.45);
        lay(g, own[side], (0.5 - px) * w + at, gap - 40 + h / 2, w, 0, 0.45);
        g.font = `600 1000px ${FONTS.sans}`; const size = 190;
        text(g, label, 0, size * 0.34 - 50, { size, weight: 600, color: ink, align: 'center', track: -0.045 * size });
      });
    };
    await words('words-code', 'Flex your code', card, 'front', [0.42, 0.3], 'Ravi');
    await words('words-nights', 'Flex your late nights', crew[who('Yuki')], 'back', [0.6, 0.4], 'Zoe');
    await words('words-tokens', 'Flex your tokens', card, 'back', [0.33, 0.4], 'Kenji');
    await words('words-year', 'Flex your whole year', crew[who('Ada')], 'front', [0.45, 0.5], 'Leon');
  }
  if (img) make('cards-flower', BLACK, (g) => {
    const s = H * 1.22; g.imageSmoothingEnabled = false; g.drawImage(img, W * 0.5 - s * 0.5, H * 0.5 - s * 0.42, s, s); g.imageSmoothingEnabled = true;
    lay(g, back, W * 0.5, H * 0.52, 1820, -24, 0.6);
  });

  // --- the glass ---
  make('glass-ember', BLACK, (g) => { light(g, 12.4, { gain: 1.8 }); tint(g, EMBER); });
  make('glass-holo', BLACK, (g) => { light(g, 9.2, { gain: 2.3 }); tint(g, holo(g)); });
  make('glass-holo-card', BLACK, (g) => { light(g, 5.6, { gain: 2.2 }); tint(g, holo(g)); lay(g, back, W * 0.5, H * 0.5, 1860, -24, 0.9); });
  make('glass-turn', BLACK, (g) => {
    // like a lenticular print: under each rib, a slice of both sides. From left to right the front gives way to the back
    const side = (f) => { const [c, k] = blank(BLACK); lay(k, f, W * 0.5, H * 0.5, 3150, -24, 0); return c; };
    const a = side(front), b = side(back), n = Math.ceil(W / RIB);
    for (let i = 0; i < n; i++) {
      const x = i * RIB, t = Math.min(1, Math.max(0, (i / (n - 1) - 0.44) / 0.46)), cut = Math.round(RIB * (1 - t));
      if (cut) g.drawImage(a, x, 0, cut, H, x, 0, cut, H);
      if (cut < RIB) g.drawImage(b, x + cut, 0, RIB - cut, H, x + cut, 0, RIB - cut, H);
      const s = g.createLinearGradient(x, 0, x + RIB, 0);
      s.addColorStop(0, 'rgba(0,0,0,0.42)'); s.addColorStop(0.3, 'rgba(0,0,0,0)'); s.addColorStop(0.75, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,0.3)');
      g.fillStyle = s; g.fillRect(x, 0, RIB + 1, H);
    }
  });
  make('glass-lens', BLACK, (g) => {
    // one round piece of ribbed glass lying on the card
    const put = (k) => aim(k, front, 0.2, 0.36, W * 0.4, H * 0.56, 3500, -24);
    put(g);
    const [m, k] = blank(BLACK); put(k);
    const cx = W * 0.4, cy = H * 0.56, r = 640;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 120; g.shadowOffsetY = 50; g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.restore();
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); refract(g, m, cx - r, cx + r, { power: 2.4, blur: 5, edge: 0.4 }); g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, r - 2, 0, 7); g.stroke();
  });
  if (tokens) make('glass-tall', BLUE, (g) => {
    // the number on its side, as tall as the picture, the ribs running across
    const [m, k] = blank(null, H, W), label = big(tokens), track = -0.055;
    k.font = `700 1000px ${FONTS.sans}`; const size = (1000 * (H - 130)) / (k.measureText(label).width + 1000 * track * (label.length - 1));
    text(k, label, H / 2 + (track * size) / 2, W / 2 + size * 0.36, { size, weight: 700, color: WHITE, align: 'center', track: track * size });
    const [p, q] = blank(null, H, W); refract(q, m, 0, H, { power: 1.5, blur: 5, edge: 0.25 });
    g.translate(0, H); g.rotate(-Math.PI / 2); g.drawImage(p, 0, 0);
  });
  return out;
}

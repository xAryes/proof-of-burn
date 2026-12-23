// Five flat posters, 4:5. One idea each, all drawn from the card's real numbers.
import { FONTS, MONTHS, big, ghMark, loadFonts, text } from './drawCard';
import { NAME } from './name';

const W = 2160, H = 2700, M = 130;
const BLACK = '#050506', WHITE = '#f4f3ef', PAPER = '#efeee9', INK = '#0b0c0e';
const num = (n) => n.toLocaleString('en-US');
const sheet = (bg, w = W, h = H) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  return [c, g];
};
const mark = (g, x, y, s, color) => { g.fillStyle = color; ghMark(g, x, y, s); };
// the largest size at which a line fills a width
const fill = (g, s, width, weight, track) => {
  g.font = `${weight} 1000px ${FONTS.sans}`; g.letterSpacing = '0px';
  return (1000 * width) / (g.measureText(s).width + track * 1000 * (s.length - 1));
};
const foot = (g, card, color, y = H - M) => {
  text(g, `github.com/${card.login}`, M, y, { size: 44, weight: 500, color });
  text(g, NAME, W - M, y, { size: 44, weight: 500, color, align: 'right' });
};

// 1. The number, half of it behind ribbed glass.
function glass(card, tokens) {
  const [c, g] = sheet(BLACK), [s, q] = sheet(BLACK);
  const short = big(tokens).replace('.0', ''), unit = { B: 'billion ', M: 'million ', K: 'thousand ' }[short.slice(-1)] || '';
  const label = unit ? short.slice(0, -1) : short, track = -0.06, size = Math.min(1900, fill(g, label, W - 2 * M + 60, 700, track));
  const base = H * 0.5 + size * 0.36, put = (k) => text(k, label, W / 2 + (track * size) / 2, base, { size, weight: 700, color: WHITE, align: 'center', track: track * size });
  put(q); put(g);
  const soft = document.createElement('canvas'); soft.width = W; soft.height = H;
  const b = soft.getContext('2d'); b.filter = 'blur(12px)'; b.drawImage(s, 0, 0);
  const top = Math.round(base - size * 0.27), rib = W / 24;
  g.fillStyle = BLACK; g.fillRect(0, top, W, H - top);
  for (let x = 0; x < W; x++) {
    const i = Math.floor(x / rib), u = (x - i * rib) / rib - 0.5;
    const from = Math.min(W - 1, Math.max(0, (i + 0.5) * rib - u * rib * 1.9)); // each rib is a lens, so it flips what is behind it
    g.globalAlpha = 0.3 + 0.7 * Math.cos(u * Math.PI) ** 0.8;
    g.drawImage(soft, from, top, 1, H - top, x, top, 1, H - top);
  }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, top - 1, W, 3);
  mark(g, M, M, 120, WHITE);
  text(g, `${unit}tokens burned`, W - M, M + 92, { size: 92, weight: 600, color: WHITE, align: 'right', track: -2 });
  foot(g, card, 'rgba(244,243,239,0.7)');
  return c;
}

// 2. One dot for every million tokens. The bright ones draw GitHub's mark.
function dots(card, tokens) {
  const [c, g] = sheet(BLACK);
  const count = Math.round(tokens / 1e6), w = W - 2 * M, h = 1960, top = M;
  const pitch = Math.sqrt((w * h) / Math.max(1, count)), cols = Math.max(1, Math.round(w / pitch)), step = w / cols;
  const [m, k] = sheet('#000', W, H); mark(k, W / 2 - 800, top + h / 2 - 800, 1600, '#fff');
  const px = k.getImageData(0, 0, W, H).data;
  for (let i = 0; i < count; i++) {
    const x = M + (i % cols + 0.5) * step, y = top + (Math.floor(i / cols) + 0.5) * step;
    const on = px[(Math.min(H - 1, Math.round(y)) * W + Math.round(x)) * 4] > 128;
    g.fillStyle = on ? WHITE : 'rgba(244,243,239,0.3)';
    g.beginPath(); g.arc(x, y, step * (on ? 0.4 : 0.2), 0, 7); g.fill();
  }
  text(g, `${num(count)} dots.`, M, 2330, { size: 170, weight: 600, color: WHITE, track: -7 });
  text(g, 'Each one is a million tokens.', M, 2450, { size: 84, weight: 500, color: 'rgba(244,243,239,0.62)', track: -2 });
  foot(g, card, 'rgba(244,243,239,0.7)');
  return c;
}

// 3. Every day of the year as one bar.
function skyline(card) {
  const [c, g] = sheet(PAPER);
  const days = card.days, last = days.reduce((a, n, i) => (n ? i : a), 0), w = W - 2 * M, base = 2370, bw = w / days.length;
  const label = num(card.total), size = Math.min(640, fill(g, label, w * 0.72, 700, -0.05)), cap = M + size * 0.92 + 110, tall = base - cap - 70;
  text(g, label, M - size * 0.04, M + size * 0.74, { size, weight: 700, color: INK, track: -0.05 * size });
  text(g, 'contributions, day by day', M, cap, { size: 84, weight: 500, color: 'rgba(11,12,14,0.6)', track: -2 });
  days.forEach((n, i) => {
    const h = n ? Math.max(6, (tall * n) / card.best) : 3;
    g.fillStyle = n === card.best ? '#1c3fdc' : n ? INK : i > last ? 'rgba(11,12,14,0.12)' : 'rgba(11,12,14,0.3)';
    g.fillRect(M + i * bw, base - h, Math.max(1, bw - 1.4), h);
  });
  let d = 0;
  MONTHS.forEach((m, i) => { text(g, m, M + d * bw, base + 62, { size: 40, weight: 500, color: 'rgba(11,12,14,0.6)' }); d += new Date(Date.UTC(card.year, i + 1, 0)).getUTCDate(); });
  const bx = M + days.indexOf(card.best) * bw;
  const left = bx < M + 500; // no room on the left early in the year
  if (card.best) text(g, `${num(card.best)} in one day`, bx + (left ? 32 : -26), base - tall + 44, { size: 56, weight: 600, color: '#1c3fdc', align: left ? 'left' : 'right', track: -1 });
  foot(g, card, 'rgba(11,12,14,0.6)');
  return c;
}

// 5. A day as a 24-hour dial. Longer rays are busier hours.
function dial(card, hours) {
  const [c, g] = sheet(BLACK);
  const cx = W / 2, cy = 1190, r0 = 470, r1 = 930, n = 24 * 6;
  const at = (i) => Number(card.ai.bh[((i % 24) + 24) % 24]) / 9;
  for (let i = 0; i < n; i++) {
    const h = Math.floor(i / 6), a = (i / n) * Math.PI * 2 - Math.PI / 2 + Math.PI / n, v = at(h), top = h === card.ai.hr;
    g.strokeStyle = top ? '#ff7a45' : WHITE; g.globalAlpha = top ? 1 : 0.25 + 0.75 * v; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    const r = r0 + 24 + (r1 - r0 - 24) * v; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.stroke();
  }
  g.globalAlpha = 1;
  [0, 6, 12, 18].forEach((h) => { const a = (h / 24) * Math.PI * 2 - Math.PI / 2; text(g, String(h).padStart(2, '0'), cx + Math.cos(a) * 405, cy + Math.sin(a) * 405 + 15, { size: 42, weight: 500, color: 'rgba(244,243,239,0.6)', align: 'center' }); });
  text(g, num(hours), cx, cy + 75, { size: 330, weight: 700, color: WHITE, align: 'center', track: -15 });
  text(g, 'hours', cx, cy + 175, { size: 76, weight: 500, color: 'rgba(244,243,239,0.62)', align: 'center', track: -1 });
  text(g, 'with my agents.', M, 2330, { size: 170, weight: 600, color: WHITE, track: -7 });
  text(g, `Busiest at ${String(card.ai.hr).padStart(2, '0')}:00.`, M, 2450, { size: 84, weight: 500, color: '#ff7a45', track: -2 });
  foot(g, card, 'rgba(244,243,239,0.7)');
  return c;
}

// 6. The bill. Its barcode is the year, one line a day.
function receipt(card, tokens, hours) {
  const [c, g] = sheet(BLACK);
  const x = 430, w = W - 2 * x, y0 = 150, y1 = H - 150, L = x + 90, R = x + w - 90, dim = 'rgba(11,12,14,0.58)';
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.035); g.translate(-W / 2, -H / 2);
  g.beginPath(); g.moveTo(x, y0);
  const teeth = 40, tw = w / teeth;
  for (let i = 0; i < teeth; i++) { g.lineTo(x + (i + 0.5) * tw, y0 + 20); g.lineTo(x + (i + 1) * tw, y0); }
  g.lineTo(x + w, y1);
  for (let i = teeth; i > 0; i--) { g.lineTo(x + (i - 0.5) * tw, y1 - 20); g.lineTo(x + (i - 1) * tw, y1); }
  g.closePath();
  const p = g.createLinearGradient(x, y0, x + w, y1); p.addColorStop(0, '#fbfaf6'); p.addColorStop(0.55, '#efeee8'); p.addColorStop(1, '#d9d8d2');
  g.shadowColor = 'rgba(255,255,255,0.10)'; g.shadowBlur = 160; g.fillStyle = p; g.fill(); g.shadowColor = 'transparent';
  let y = y0 + 130;
  mark(g, W / 2 - 80, y, 160, INK); y += 270;
  text(g, NAME, W / 2, y, { size: 104, weight: 700, color: INK, align: 'center', track: -4 }); y += 72;
  text(g, `@${card.login}`, W / 2, y, { size: 50, weight: 500, color: dim, align: 'center' }); y += 90;
  const rule = () => { g.strokeStyle = 'rgba(11,12,14,0.45)'; g.lineWidth = 4; g.setLineDash([16, 14]); g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); g.setLineDash([]); };
  const row = (a, b) => { text(g, a, L, y, { size: 56, weight: 500, color: INK }); text(g, b, R, y, { size: 56, weight: 600, color: INK, align: 'right' }); y += 86; };
  rule(); y += 96;
  row('Contributions', num(card.total)); row('Hours with agents', num(hours));
  row('Sessions', num(card.ai.c.s + card.ai.x.s)); row('Replies', num(card.ai.c.m + card.ai.x.m));
  if (card.ai.c.t) row('Claude Code tokens', big(card.ai.c.t)); if (card.ai.x.t) row('Codex tokens', big(card.ai.x.t));
  y -= 14; rule(); y += 215;
  text(g, 'Total', L, y, { size: 84, weight: 700, color: INK, track: -2 });
  text(g, big(tokens), R, y, { size: 250, weight: 700, color: INK, align: 'right', track: -12 }); y += 74;
  text(g, 'tokens burned', R, y, { size: 50, weight: 500, color: dim, align: 'right' }); y += 84; rule(); y += 70;
  const bw = (R - L) / card.days.length, bh = y1 - y - 210;
  card.days.forEach((n, i) => { if (n) { g.fillStyle = INK; g.fillRect(L + i * bw, y, bw * (0.45 + 0.55 * Math.min(1, (4 * n) / card.best)), bh); } });
  text(g, 'No refunds.', W / 2, y + bh + 92, { size: 56, weight: 600, color: INK, align: 'center' });
  g.restore();
  return c;
}

export async function makePosters(card) {
  await loadFonts();
  const out = { skyline: skyline(card) };
  if (card.ai) {
    const tokens = card.ai.c.t + card.ai.x.t, hours = card.ai.c.h + card.ai.x.h;
    if (tokens) Object.assign(out, { glass: glass(card, tokens), dots: dots(card, tokens), receipt: receipt(card, tokens, hours) });
    if (card.ai.bh && hours) out.dial = dial(card, hours);
  }
  return out;
}

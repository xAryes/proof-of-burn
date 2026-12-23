// Paints the card into canvases for the WebGL shader.
// ink  = the printed card.
// foil = a mask: red channel  -> stamped foil (turns into holographic metal)
//               green channel -> hologram laminate over the photo (the photo shimmers)
// `p` (0..1) is reveal progress for animations: days fill in, the number counts up.

export const CARD_W = 1200;
export const CARD_H = 756;
export const FONTS = { sans: "'Instrument Sans', 'Helvetica Neue', Arial, sans-serif", hand: "'Caveat', 'Bradley Hand', cursive" };
export const INK = '#15171c';
export const MUTE = 'rgba(21,23,28,0.52)';
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const GH_PATH = 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z';

export async function loadFonts() {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all([
    document.fonts.load(`600 100px ${FONTS.sans}`),
    document.fonts.load(`500 20px ${FONTS.sans}`),
    document.fonts.load(`400 20px ${FONTS.sans}`),
    document.fonts.load(`400 40px ${FONTS.hand}`),
  ]).catch(() => {});
}

export function loadAvatar(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src.startsWith('data:') ? src : src + (src.includes('?') ? '&' : '?') + 's=600';
  });
}

export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function ghMark(g, x, y, size) {
  g.save(); g.translate(x, y); g.scale(size / 16, size / 16); g.fill(new Path2D(GH_PATH)); g.restore();
}

export function text(g, t, x, y, { size = 20, weight = 500, color = INK, align = 'left', track = 0, font = FONTS.sans } = {}) {
  g.font = `${weight} ${size}px ${font}`;
  g.fillStyle = color; g.textAlign = align;
  if (!track) { g.fillText(t, x, y); return; }
  // negative tracking for big display numbers
  const ws = [...t].map((ch) => g.measureText(ch).width + track);
  const total = ws.reduce((a, b) => a + b, 0) - track;
  let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
  g.textAlign = 'left';
  [...t].forEach((ch, i) => { g.fillText(ch, cx, y); cx += ws[i]; });
}

export const pct = (c) => (c?.coauth && c.coauth.all > 0 && c.coauth.claude > 0 ? Math.round((100 * c.coauth.claude) / c.coauth.all) : null);
// 10 212: a space, since a comma reads as a decimal in half the world
export const say = (n) => n.toLocaleString('en-US').replace(/,/g, '\u2004');
const cut = (v) => (v < 99.95 ? v.toFixed(1).replace('.0', '') : String(Math.round(v)));
export const big = (n) => n >= 1e9 ? `${cut(n / 1e9)}B` : n >= 1e6 ? `${cut(n / 1e6)}M` : n >= 1e3 ? `${cut(n / 1e3)}K` : String(n);
export const prettyModel = (m) => {
  if (!m) return null;
  const c = m.match(/claude-(opus|sonnet|haiku|fable)-(\d+)(?:-(\d{1,2})(?!\d))?/i);
  if (c) return `${c[1][0].toUpperCase()}${c[1].slice(1)} ${c[2]}${c[3] ? `.${c[3]}` : ''}`;
  const g = m.match(/^gpt-([\d.]+)/i);
  return g ? `GPT-${g[1]}` : m;
};
// days where the person both committed and worked with AI
export const sharedDays = (c) => (c.ai ? c.ai.days.filter((d) => c.days[d] > 0).length : 0);

export const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

// Heatmap levels: 4 clear steps from the person's own quartiles; top ~8% are "peak" days.
export function levels(card) {
  const active = card.days.filter((n) => n > 0).sort((a, b) => a - b);
  const q = (f) => active.length ? active[Math.min(active.length - 1, Math.floor(f * active.length))] : 1;
  const [q1, q2, q3, q9] = [q(0.25), q(0.5), q(0.75), q(0.92)];
  return (n) => (!n ? 0 : n <= q1 ? 1 : n <= q2 ? 2 : n <= q3 ? 3 : n >= q9 ? 5 : 4);
}

export function drawHeatmap(g, card, x0, y0, width, { p = 1, gf = null, ink = INK, empty = 'rgba(21,23,28,0.06)', labels = true, ring = true } = {}) {
  const cols = 53, pitch = width / cols, size = pitch - Math.max(2.5, pitch * 0.2);
  const lv = levels(card);
  const alpha = [0, 0.2, 0.4, 0.64, 0.88, 1];
  const reveal = Math.floor(ease(p * 1.1) * card.days.length);
  let best = null;
  card.days.forEach((n, i) => {
    const k = i + card.firstWeekday;
    const x = x0 + Math.floor(k / 7) * pitch, y = y0 + (k % 7) * pitch;
    const l = i < reveal ? lv(n) : 0;
    g.fillStyle = l ? ink : empty;
    g.globalAlpha = l ? alpha[l] : 1;
    rr(g, x, y, size, size, size * 0.22); g.fill();
    g.globalAlpha = 1;
    if (l === 5 && gf) { gf.fillStyle = n === card.best ? 'rgb(255,0,0)' : 'rgb(215,0,0)'; rr(gf, x, y, size, size, size * 0.22); gf.fill(); }
    if (n === card.best && !best && i < reveal) best = [x + size / 2, y + size / 2];
  });
  if (ring && best && p >= 0.95) {
    g.strokeStyle = ink; g.lineWidth = Math.max(1.5, pitch * 0.1);
    g.beginPath(); g.arc(best[0], best[1], size * 1.0, 0, Math.PI * 2); g.stroke();
  }
  if (labels) {
    MONTHS.forEach((m, i) => {
      const d = Math.round((Date.UTC(card.year, i, 1) - Date.UTC(card.year, 0, 1)) / 864e5) + card.firstWeekday;
      text(g, m, x0 + Math.floor(d / 7) * pitch, y0 + 7 * pitch + pitch * 0.95, { size: Math.round(pitch * 0.72), weight: 500, color: MUTE });
    });
  }
  return { height: 7 * pitch, best };
}

function canvases(scale) {
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = CARD_W * scale; c.height = CARD_H * scale;
    const g = c.getContext('2d');
    g.scale(scale, scale);
    return [c, g];
  };
  const [ink, gi] = mk();
  const [foil, gf] = mk();
  const bg = gi.createLinearGradient(0, 0, CARD_W, CARD_H);
  bg.addColorStop(0, '#fbfbfa'); bg.addColorStop(1, '#f0f0ee');
  gi.fillStyle = bg; gi.fillRect(0, 0, CARD_W, CARD_H);
  gf.fillStyle = '#000'; gf.fillRect(0, 0, CARD_W, CARD_H);
  return { ink, gi, foil, gf, scale };
}

// The photo, printed with a hologram laminate: green channel of the foil mask follows its tones.
function photo(gi, gf, img, x, y, w, h, r, scale) {
  gi.save(); rr(gi, x, y, w, h, r); gi.clip();
  gi.fillStyle = '#e6e6e3'; gi.fillRect(x, y, w, h);
  if (img) {
    const s = Math.max(w / img.width, h / img.height);
    gi.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
  }
  gi.restore();
  // laminate mask from the photo's tones (brighter parts flash more)
  const off = document.createElement('canvas');
  off.width = Math.round(w * scale); off.height = Math.round(h * scale);
  const o = off.getContext('2d');
  o.fillStyle = '#e6e6e3'; o.fillRect(0, 0, off.width, off.height);
  if (img) {
    const s = Math.max(off.width / img.width, off.height / img.height);
    o.drawImage(img, (off.width - img.width * s) / 2, (off.height - img.height * s) / 2, img.width * s, img.height * s);
  }
  const d = o.getImageData(0, 0, off.width, off.height), px = d.data;
  for (let i = 0; i < px.length; i += 4) {
    const L = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
    px[i] = 0; px[i + 1] = Math.round(255 * (0.35 + 0.55 * L)); px[i + 2] = 0; px[i + 3] = 255;
  }
  o.putImageData(d, 0, 0);
  gf.save(); rr(gf, x, y, w, h, r); gf.clip();
  gf.drawImage(off, x, y, w, h);
  gf.restore();
}

export function drawFront(card, img, scale = 2, p = 1) {
  const { ink, gi, foil, gf } = canvases(scale);
  const P = 52;

  // photo, left
  photo(gi, gf, img, P, P, 340, 430, 26, scale);

  // name + handle, GitHub mark
  const X = P + 340 + 44, R = CARD_W - P;
  let nm = card.name;
  gi.font = `600 40px ${FONTS.sans}`;
  while (gi.measureText(nm).width > R - X - 80 && nm.length > 4) nm = nm.slice(0, -2) + '…';
  text(gi, nm, X, P + 40, { size: 40, weight: 600, track: -0.6 });
  text(gi, `@${card.login}`, X, P + 74, { size: 23, weight: 400, color: MUTE });
  gi.fillStyle = INK; ghMark(gi, R - 42, P + 6, 42);
  gf.fillStyle = 'rgb(255,0,0)'; ghMark(gf, R - 42, P + 6, 42);

  // the number
  const shown = say(Math.round(card.total * ease(p * 1.15)));
  let ns = 150;
  gi.font = `600 ${ns}px ${FONTS.sans}`;
  while (gi.measureText(say(card.total)).width > R - X && ns > 80) { ns -= 6; gi.font = `600 ${ns}px ${FONTS.sans}`; }
  text(gi, shown, X - 6, P + 236, { size: ns, weight: 600, track: -ns * 0.04 });
  gf.font = gi.font; gf.fillStyle = 'rgb(255,0,0)';
  text(gf, shown, X - 6, P + 236, { size: ns, weight: 600, track: -ns * 0.04, color: 'rgb(255,0,0)' });
  text(gi, 'contributions', X, P + 282, { size: 24, weight: 500, color: MUTE });

  // three facts
  const share = pct(card);
  const facts = [[say(card.best), `best day, ${card.bestLabel}`], [`${card.streak}`, 'day streak'],
    share ? [`${share}%`, 'commits with Claude'] : [card.topDay.replace(/s$/, ''), 'top day']];
  const cw = (R - X) / 3;
  facts.forEach(([v, k], i) => {
    text(gi, v, X + i * cw, P + 378, { size: 34, weight: 600, track: -0.5 });
    text(gi, k, X + i * cw, P + 408, { size: 18, weight: 400, color: MUTE });
  });

  // the year
  drawHeatmap(gi, card, P, 528, CARD_W - 2 * P, { p, gf });
  return { ink, foil };
}

function bars(gi, gf, card, ti, top, x0, by, width, maxH, label) {
  const bw = width / 12;
  card.months.forEach((n, i) => {
    const h = Math.max(4, (n / top) * maxH);
    const x = x0 + i * bw + bw * 0.12, w = bw * 0.76;
    gi.fillStyle = i === ti ? INK : 'rgba(21,23,28,0.14)';
    rr(gi, x, by - h, w, h, Math.min(9, w * 0.25, h / 2)); gi.fill();
    if (i === ti) { gf.fillStyle = 'rgb(255,0,0)'; rr(gf, x, by - h, w, h, Math.min(9, w * 0.25, h / 2)); gf.fill(); }
    text(gi, label < 16 ? MONTHS[i][0] : MONTHS[i], x + w / 2, by + label * 1.7, { size: label, weight: 500, color: i === ti ? INK : MUTE, align: 'center' });
  });
}

// The back is a different stock: dark, with a magnetic stripe, a signature strip and a
// hologram sticker. Its foil is bright (blue channel of the mask) so it reads on black.
export function drawBack(card, img, scale = 2) {
  const { ink, gi, foil, gf } = canvases(scale);
  const P = 52, R = CARD_W - P, W = CARD_W, H = CARD_H;
  const WHITE = '#f2f2ef', DIM = 'rgba(242,242,239,0.52)', FAINT = 'rgba(242,242,239,0.1)';
  const CLAUDE = '#e08a66', CODEX = '#2fbf98';
  const BRIGHT = 'rgb(255,0,255)';
  const top = Math.max(1, ...card.months);
  const ti = card.months.indexOf(top);
  const ai = card.ai, share = pct(card);
  const stamp = (t, x, y, o) => { text(gi, t, x, y, { ...o, color: WHITE }); text(gf, t, x, y, { ...o, color: BRIGHT }); };
  const hasAi = ai && (ai.c.t || ai.x.t || ai.c.h || ai.x.h);

  // stock
  const bg = gi.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#18191d'); bg.addColorStop(1, '#0d0e11');
  gi.fillStyle = bg; gi.fillRect(0, 0, W, H);

  // magnetic stripe
  const ms = gi.createLinearGradient(0, 40, 0, 116);
  ms.addColorStop(0, '#050506'); ms.addColorStop(0.5, '#15161a'); ms.addColorStop(1, '#050506');
  gi.fillStyle = ms; gi.fillRect(0, 40, W, 76);

  // signature strip
  const sx = P, sy = 140, sw = 700, sh = 58;
  gi.save(); rr(gi, sx, sy, sw, sh, 5); gi.clip();
  gi.fillStyle = '#ecebe6'; gi.fillRect(sx, sy, sw, sh);
  gi.strokeStyle = 'rgba(36,68,143,0.09)'; gi.lineWidth = 1;
  for (let x = sx - sh; x < sx + sw; x += 8) { gi.beginPath(); gi.moveTo(x, sy + sh); gi.lineTo(x + sh, sy); gi.stroke(); }
  gi.restore();
  text(gi, '@' + card.login, sx + 20, sy + 43, { size: 38, weight: 400, color: '#24448f', font: FONTS.hand });

  // hologram sticker (all foil) with the GitHub mark knocked out
  const hx = R - 120, hy = 132, hw = 120, hh = 76;
  gf.fillStyle = BRIGHT; rr(gf, hx, hy, hw, hh, 10); gf.fill();
  gi.fillStyle = '#c9ccd6'; rr(gi, hx, hy, hw, hh, 10); gi.fill();
  gf.fillStyle = '#000'; ghMark(gf, hx + hw / 2 - 20, hy + hh / 2 - 20, 40);
  gi.fillStyle = '#1b1c22'; ghMark(gi, hx + hw / 2 - 20, hy + hh / 2 - 20, 40);

  if (hasAi) {
    // hero: tokens burned
    const tokens = ai.c.t + ai.x.t;
    text(gi, 'Tokens burned', P, 262, { size: 20, weight: 500, color: DIM });
    stamp(big(tokens), P - 5, 378, { size: 124, weight: 600, track: -4.5 });
    // split bar by agent
    const bw = 520, by = 404;
    const cw = tokens ? Math.max(ai.c.t ? 8 : 0, bw * ai.c.t / tokens) : 0;
    gi.fillStyle = FAINT; rr(gi, P, by, bw, 8, 4); gi.fill();
    if (cw) { gi.fillStyle = CLAUDE; rr(gi, P, by, cw, 8, 4); gi.fill(); }
    if (ai.x.t) { const xw = Math.max(8, bw * ai.x.t / tokens); gi.fillStyle = CODEX; rr(gi, P + bw - xw, by, xw, 8, 4); gi.fill(); }
    const leg = (col, label, x) => { gi.fillStyle = col; gi.beginPath(); gi.arc(x + 5, 437, 5, 0, Math.PI * 2); gi.fill(); };
    leg(CLAUDE, '', P); text(gi, `Claude Code ${big(ai.c.t)}`, P + 16, 443, { size: 16, weight: 500, color: DIM });
    if (ai.x.t) { leg(CODEX, '', P + 230); text(gi, `Codex ${big(ai.x.t)}`, P + 246, 443, { size: 16, weight: 500, color: DIM }); }

    // four stats, 2 x 2
    const stats = [
      [`${say(ai.c.h + ai.x.h)} h`, 'with your agents'],
      [say(ai.c.s + ai.x.s), 'sessions'],
      [big(ai.c.m + ai.x.m), 'replies'],
      share ? [`${share}%`, 'commits written with Claude'] : [prettyModel(ai.c.mod || ai.x.mod) || '-', 'favourite model'],
    ];
    stats.forEach(([v, k], i) => {
      const x = 660 + (i % 2) * 250, y = 290 + Math.floor(i / 2) * 92;
      text(gi, v, x, y, { size: 38, weight: 600, color: WHITE, track: -0.8 });
      text(gi, k, x, y + 26, { size: 15, weight: 400, color: DIM });
    });
  } else {
    text(gi, 'Your biggest month', P, 262, { size: 20, weight: 500, color: DIM });
    stamp(LONG[ti], P - 4, 370, { size: 104, weight: 600, track: -3 });
    text(gi, `${say(top)} contributions`, P, 410, { size: 19, weight: 400, color: DIM });
    [[`${card.active}`, 'active days'], [`${card.streak}`, 'day streak'], [share ? `${share}%` : card.topDay, share ? 'commits written with Claude' : 'favourite day']].forEach(([v, k], i) => {
      const x = 660 + (i % 2) * 250, y = 290 + Math.floor(i / 2) * 92;
      text(gi, v, x, y, { size: 38, weight: 600, color: WHITE });
      text(gi, k, x, y + 26, { size: 15, weight: 400, color: DIM });
    });
  }

  gi.fillStyle = 'rgba(242,242,239,0.08)'; gi.fillRect(P, 478, W - 2 * P, 1.5);

  // the year as a barcode: commits on top, AI days below
  const yx = P, yw = 660, days = card.days.length, step = yw / days;
  const lv = levels(card);
  text(gi, hasAi ? 'Your year · commits and AI' : 'Your year', yx, 516, { size: 16, weight: 500, color: DIM });
  const aiSet = new Set(ai ? ai.days : []);
  card.days.forEach((n, i) => {
    const l = lv(n);
    const x = yx + i * step;
    if (l) { gi.fillStyle = `rgba(242,242,239,${[0, 0.25, 0.45, 0.7, 0.9, 1][l]})`; gi.fillRect(x, 536, Math.max(1, step - 0.4), 64); }
    if (l === 5) { gf.fillStyle = BRIGHT; gf.fillRect(x, 536, Math.max(1, step - 0.4), 64); }
    if (aiSet.has(i)) { gi.fillStyle = CLAUDE; gi.fillRect(x, 608, Math.max(1, step - 0.4), 22); }
  });
  if (!hasAi) { gi.fillStyle = FAINT; gi.fillRect(yx, 608, yw, 2); }
  ['Jan', 'Apr', 'Jul', 'Oct'].forEach((m, q) => text(gi, m, yx + [0, 90, 181, 273][q] * step, 656, { size: 13, weight: 500, color: DIM }));

  // your day: 24 hours with the agents
  const dx = 772, dw = R - dx;
  if (ai && ai.bh) {
    text(gi, `Your day · busiest at ${String(ai.hr).padStart(2, '0')}:00`, dx, 516, { size: 16, weight: 500, color: DIM });
    const bw = dw / 24;
    [...ai.bh].forEach((d, h) => {
      const v = +d / 9, bh = Math.max(3, v * 94);
      gi.fillStyle = h === ai.hr ? WHITE : 'rgba(242,242,239,0.22)';
      rr(gi, dx + h * bw + 1.5, 630 - bh, bw - 3, bh, Math.min(3, bh / 2)); gi.fill();
      if (h === ai.hr) { gf.fillStyle = BRIGHT; rr(gf, dx + h * bw + 1.5, 630 - bh, bw - 3, bh, Math.min(3, bh / 2)); gf.fill(); }
    });
    ['00', '06', '12', '18'].forEach((t, i) => text(gi, t, dx + i * 6 * bw, 656, { size: 13, weight: 500, color: DIM }));
  } else if (ai) {
    text(gi, 'Busiest hour', dx, 516, { size: 16, weight: 500, color: DIM });
    stamp(`${String(ai.hr).padStart(2, '0')}:00`, dx - 3, 610, { size: 76, weight: 600, track: -2 });
  } else {
    text(gi, 'Add your AI year', dx, 516, { size: 16, weight: 500, color: DIM });
    text(gi, 'Connect Claude Code and Codex', dx, 560, { size: 20, weight: 600, color: WHITE });
    text(gi, 'on your card page', dx, 588, { size: 20, weight: 600, color: WHITE });
  }

  const models = ai ? [ai.c.mod, ai.x.mod].filter(Boolean).map(prettyModel).join(' · ') : '';
  text(gi, models || `${say(card.total)} contributions`, P, H - 30, { size: 15, weight: 500, color: DIM });
  text(gi, 'Card by github.com/xAryes', R, H - 30, { size: 15, weight: 500, color: DIM, align: 'right' });
  return { ink, foil };
}

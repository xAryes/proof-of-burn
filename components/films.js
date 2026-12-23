// Four short films, 4:5, made of flat cards: the wheel, the wall, the deal and the close-ups.   npm run films
// 17 beats each. Things happen on beats 3, 7, 11 and 13, like the 3D film, so the same music fits.
import { FONTS, ghMark, loadAvatar, loadFonts, text } from './drawCard';
import { makeCardRenderer } from './cardRenderer';
import { makeBackdrop } from './backdrop';
import { makeFaces } from './stills';
import { makePeople } from './people';
import { NAME } from './name';

const W = 1080, H = 1350, R = 0.63, FPS = 60, BEAT = 60 / 87.4, PAD = 90, BLACK = '#050506', WHITE = '#f4f3ef', BLUE = '#1c3fdc';
const rad = (d) => (d * Math.PI) / 180, clamp = (v) => Math.min(1, Math.max(0, v)), mix = (a, b, k) => a + (b - a) * k;
const smooth = (v) => { v = clamp(v); return v * v * v * (v * (v * 6 - 15) + 10); };
const out = (v, p = 4) => 1 - (1 - clamp(v)) ** p;
const back = (v, s = 1.4) => { v = clamp(v) - 1; return 1 + (s + 1) * v ** 3 + s * v * v; }; // goes a little past, then settles
const blank = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return [c, g]; };
const HOLO = ['#1c3fdc', '#8f7bff', '#ff8fc4', '#ffb27a', '#f6ec9a', '#9af0d0', '#4d7dff'];

export async function makeFilms(card, only) {
  await loadFonts();
  const img = await loadAvatar(card.avatar), many = only !== 'closeups';
  // a card ready to lay down: 1000 wide, its shadow already around it
  const sprite = (f) => { const [c, g] = blank(1000 + 2 * PAD, 630 + 2 * PAD); g.shadowColor = 'rgba(0,0,0,0.62)'; g.shadowBlur = 60; g.shadowOffsetY = 10; g.drawImage(f, PAD, PAD, 1000, 630); return c; };
  const all = [];
  for (const p of many ? [card, ...makePeople(card)] : [card]) { const f = await makeFaces(p, 0.5); all.push([sprite(f.front), sprite(f.back)]); }
  const N = all.length;
  const lay = (g, s, x, y, w, deg = 0, flip = 1) => { const k = w / 1000; g.save(); g.translate(x, y); g.rotate(rad(deg)); g.scale(k, k * flip); g.drawImage(s, -500 - PAD, -315 - PAD); g.restore(); };
  // the main card, in perspective, with its foil. wide = its width on the picture when it faces us
  const three = makeCardRenderer(card, img, W, H, 2.4, 0.42);
  const hero = (g, ry, rx, wide, { x = 0, y = 0, z = 0, shade = 0.7 } = {}) => {
    three.draw(ry, rx, (1.5873 * W) / wide / (2 * Math.tan(0.21) * (W / H)));
    g.save(); g.translate(W / 2 + x, H / 2 + y); g.rotate(rad(z)); if (shade) { g.shadowColor = `rgba(0,0,0,${shade})`; g.shadowBlur = 70; g.shadowOffsetY = 26; } g.drawImage(three.canvas, -W / 2, -H / 2); g.restore();
  };
  // from the flat card to the one in perspective, without a jump in the foil
  const melt = (g, s, w, k) => { if (k < 1) { g.save(); g.globalAlpha = 1 - smooth(k); lay(g, s, W / 2, H / 2, w); g.restore(); } };
  // ribbed glass over the picture, from x0 to the right edge
  const [copy, cg] = blank(), RIB = W / 24;
  const glass = (g, x0) => {
    if (x0 >= W) return;
    cg.globalCompositeOperation = 'copy'; cg.filter = 'blur(5px)'; cg.drawImage(g.canvas, 0, 0); cg.filter = 'none';
    for (let x = Math.max(0, Math.round(x0)); x < W; x++) {
      const q = (x - x0) / RIB, i = Math.floor(q), u = q - i - 0.5, from = Math.round(x0 + (i + 0.5 + u * 2.3 + 30 * u ** 5) * RIB);
      g.drawImage(copy, Math.min(W - 1, Math.max(0, from)), 0, 1, H, x, 0, 1, H);
      g.fillStyle = `rgba(0,0,0,${0.55 * Math.abs(u * 2) ** 2.5})`; g.fillRect(x, 0, 1, H);
    }
    if (x0 > 0) { g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(x0, 0, 2, H); }
  };
  const paint = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
  const pane = (b) => (b < 2.8 ? 0 : smooth((b - 2.8) / 0.55) * (W + 40)); // the glass leaves on beat 3
  // slow light behind ribbed glass, at the back
  const light = makeBackdrop(W, H);
  const glow = (g, b, k = 1, mode = 'source-over') => { if (k <= 0) return; light.draw(6 + b * 1.1, 0, 0.6); g.save(); g.globalAlpha = k; g.globalCompositeOperation = mode; g.filter = 'contrast(1.35) brightness(1.5)'; g.drawImage(light.canvas, 0, 0); g.restore(); };
  // how each film ends: on beat 13 the glass comes back over the card, and leaves on the name
  const ease = (v) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(v));
  const back0 = (g, b) => { if (only === 'deal') { paint(g, BLUE); glow(g, b, 0.3 * smooth((b - 10.6) / 1.2), 'screen'); } else if (only === 'closeups') stage(g, b); else { paint(g, BLACK); glow(g, b, smooth((b - (only === 'wheel' ? 10.97 : 10.4)) / 1.4)); } };
  const title = (g, b, k) => {
    const s = 1 + Math.max(0, b - 13) * 0.008;
    g.save(); g.translate(W / 2, H / 2); g.scale(s, s); g.globalAlpha = k;
    if (only !== 'deal') { g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 60; }
    g.fillStyle = WHITE; ghMark(g, -75, -215, 150);
    text(g, NAME, 0, 90, { size: 152, weight: 600, color: WHITE, align: 'center', track: -6 });
    text(g, `github.com/${card.login}`, 0, 168, { size: 42, weight: 500, color: 'rgba(244,243,239,0.8)', align: 'center' });
    g.restore();
  };
  const [under, ug] = blank();
  const end = (g, b, draw) => {
    const k = smooth((b - 13.15) / 0.55); // the card becomes the name while the glass covers both
    if (k < 1) draw(g, b);
    if (k > 0) { back0(ug, b); if (only !== 'deal') { ug.fillStyle = 'rgba(5,5,6,0.66)'; ug.fillRect(0, 0, W, H); } title(ug, b, 1); g.save(); g.globalAlpha = k; g.drawImage(under, 0, 0); g.restore(); }
    glass(g, b < 13.4 ? (W + 40) * (1 - smooth((b - 12.7) / 0.55)) : (W + 40) * smooth((b - 13.75) / 0.6));
    const dark = smooth((b - 16.1) / 0.85); if (dark) { g.fillStyle = `rgba(5,5,6,${dark})`; g.fillRect(0, 0, W, H); }
  };

  // --- 1. the wheel: a stack opens into a ring, one card per beat goes by, then it closes on the main card ---
  const wheel = (g, b) => {
    paint(g, BLACK);
    const open = b < 10 ? back((b - 3) / 1.1, 0.9) : 1 - smooth((b - 10) / 0.95), n = Math.floor(b), f = b - n;
    const clicks = b < 4 ? 0 : Math.min(6, n - 4 + back(f / 0.42, 1.6)), base = -90 - clicks * (360 / N), turn = b < 10 ? mix(0, base, open) : mix(-360, base, open);
    const size = mix(mix(560, 760, smooth(b / 3)), 760, clamp((b - 3) * 2)) * (1 + 0.025 * Math.max(0, b - 4)) , hub = 165 * open * (size / 760), push = size / 2;
    const place = (q, i) => {
      const a = turn + i * (360 / N) * Math.min(1, open), d = rad(a), r = (push + hub) * clamp(open * 1.4), t = 7 + (((i % N) * 1.6) / N), h = clamp((b - t) / 0.5), c = Math.cos(Math.PI * smooth(h)); // on 7 they turn over, one after another
      const side = ((i % N) % 2) ^ (h >= 0.5 ? 1 : 0);
      lay(q, all[i % N][side], W / 2 + Math.cos(d) * r, H / 2 + Math.sin(d) * r, size, a, Math.max(0.02, Math.abs(c)));
    };
    if (b >= 10.97) { // the main card, alone
      const k = smooth((b - 10.97) / 0.5); back0(g, b); hero(g, 180 + 196 * ease((b - 11) / 1.6) + 7 * Math.max(0, b - 11.8), 0, mix(size, 960, k)); melt(g, all[0][1], mix(size, 960, k), (b - 10.97) / 0.35); return;
    }
    if (open < 0.999 || b < 4.2) { for (let i = 1; i <= N; i++) place(g, i); } // the main card is the last one, on top
    else for (let w = 0; w < 3; w++) {
      const mid = -90 + w * 120, [c, q] = scratch; q.globalCompositeOperation = 'source-over'; paint(q, BLACK);
      // same order all the way round, starting opposite to the part we keep
      const first = Math.round(((mid + 180 - turn) / 360) * N);
      for (let j = 0; j < N; j++) place(q, (((first + j) % N) + N) % N);
      g.save(); g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, 2000, rad(mid - 60.3), rad(mid + 60.3)); g.clip(); g.drawImage(c, 0, 0); g.restore();
    }
    glass(g, pane(b));
  };
  const scratch = blank();

  // --- 2. the wall: rows of people sliding past each other, then straight into the main one ---
  const wall = (g, b) => {
    paint(g, BLACK);
    if (b > 10.4) back0(g, b);
    const gx = 1040, gy = 670, into = smooth((b - 9.6) / 1.5);
    const go = (x) => { const n = Math.floor(x); return n + mix(out((x - n) / 0.75, 3), x - n, 0.35); }, slide = go(Math.max(0, b - 3)) * 360 + b * 60;
    const wide = mix(0.62, 0.34, smooth((b - 6.7) / 0.9)), s = mix(b < 3 ? mix(0.8, 0.72, b / 3) : mix(0.72, wide, smooth((b - 3) / 0.5)), 0.96, into);
    const dir = (r) => (r & 1 ? -1 : 1), at = (q, r) => q * gx + (r & 1 ? gx / 2 : 0) + dir(r) * (slide - 9.6 * 60);
    const hx = at(-2, 0), hy = 0; // where the main card is
    g.save(); g.translate(W / 2, H / 2); g.rotate(rad(mix(-24, 0, into))); g.scale(s, s); g.translate(-mix(0, hx, into), -mix(0, hy, into));
    for (let r = -5; r <= 5; r++) for (let q = -9; q <= 9; q++) {
      const x = at(q, r), y = r * gy; if (Math.hypot(x - mix(0, hx, into), y) * s > 1500 || (b >= 11.1)) continue;
      const mine = q === -2 && r === 0; let i = (((((q + 2) + r * 5) % (N - 1)) + N - 1) % (N - 1)) + 1; if (mine) i = 0;
      g.globalAlpha = mine ? 1 : 1 - smooth((b - 10.5) / 0.6); g.save(); g.translate(x, y); g.drawImage(all[i][mine ? 0 : (q + r) & 1], -500 - PAD, -315 - PAD); g.restore();
    }
    g.restore(); g.globalAlpha = 1;
    if (b >= 11.1) { hero(g, 180 * ease((b - 11.05) / 1.6) + 9 * Math.max(0, b - 11.8), 0, 960 + 14 * (b - 11.1)); melt(g, all[0][0], 960, (b - 11.1) / 0.35); }
    glass(g, pane(b));
  };

  // --- 3. the deal: cards thrown on a blue table, two per beat ---
  const spot = (i) => { const h = (k) => (i * k + 0.31) % 1; return [W / 2 + (h(0.7549) - 0.5) * 560, H / 2 + (h(0.5698) - 0.5) * 900, (h(0.6180) - 0.5) * 60]; };
  const deal = (g, b) => {
    const when = (i) => (i < 3 ? i + (i ? 0 : 0.45) : 3 + (i - 3) * 0.5), last = N + 4; let hit = 0;
    back0(g, b); g.save();
    for (let i = 0; i < last; i++) { const k = b - when(i) - 0.02; if (k > 0) hit += Math.exp(-k * 9) * (b > 3 ? 1 : 0.4); }
    const z = 1 + 0.012 * hit + 0.05 * smooth(b / 10); g.translate(W / 2, H / 2); g.scale(z, z); g.rotate(rad(0.25 * hit)); g.translate(-W / 2, -H / 2);
    const clear = smooth((b - 10.55) / 0.55); // everyone makes room for the last card
    for (let i = 0; i < last; i++) {
      const k = (b - when(i) + 0.22) / 0.26; if (k <= 0) continue;
      const [x, y, a] = spot(i + 5), f = out(k, 2.4), away = 1500 * clear, d = Math.atan2(y - H / 2, x - W / 2);
      g.globalAlpha = clamp(k * 3); lay(g, all[(i % (N - 1)) + 1][i % 2], x + (1 - f) * 260 + Math.cos(d) * away, y - (1 - f) * 900 + Math.sin(d) * away, 820 * mix(1.5, 1, f), a + (1 - f) * 40 + clear * 50); g.globalAlpha = 1;
    }
    g.restore();
    if (b > 10.4) { const f = out((b - 10.45) / 0.5, 3); hero(g, 14 + 166 * ease((b - 11.1) / 1.6) + 7 * Math.max(0, b - 11.8), 0, mix(1700, 960, f), { y: mix(-1300, 0, f), z: mix(-30, -6, f) + 6 * ease((b - 11.1) / 1.6), shade: 0.45 }); }
    glass(g, pane(b));
  };

  // --- 4. close-ups: the main card only, one detail at a time, then in front of coloured light ---
  let big1, tint;
  if (only === 'closeups') { big1 = await makeFaces(card, 2); const [c, q] = blank(); const l = q.createLinearGradient(0, H * 0.95, W, H * 0.05); HOLO.forEach((h, i) => l.addColorStop(i / 6, h)); q.fillStyle = l; q.fillRect(0, 0, W, H); tint = c; }
  // side, point on the card, width, angle, which way it drifts
  const SHOTS = [['front', 0.18, 0.38, 2900, -24, 1], ['front', 0.55, 0.31, 1750, -24, -1], ['front', 0.86, 0.79, 3000, -24, 1], ['front', 0.92, 0.8, 5200, 0, -1], ['back', 0.24, 0.26, 2500, -24, 1], ['back', 0.22, 0.45, 1950, 0, -1], ['back', 0.83, 0.77, 2500, -24, 1], ['back', 0.4, 0.77, 4000, -24, -1]];
  function stage(g, b) {
    paint(g, BLACK); light.draw(6 + b * 1.1, 0, 0.6);
    g.save(); g.globalAlpha = b < 3 ? smooth(b / 1.6) : 1; g.filter = 'contrast(1.35) brightness(1.9)'; g.drawImage(light.canvas, 0, 0); g.restore(); g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(tint, 0, 0); g.restore();
  }
  const closeups = (g, b) => {
    paint(g, BLACK);
    if (b >= 3 && b < 7) {
      const n = Math.floor((b - 3) * 2), f = (b - 3) * 2 - n, [side, px, py, w0, deg, way] = SHOTS[n], w = w0 * (1 + 0.05 * f + 0.1 * (1 - out(f / 0.4))), a = rad(deg);
      const dx = (0.5 - px) * w + way * (f - 0.5) * 60, dy = (0.5 - py) * w * R;
      g.save(); g.translate(W / 2, H / 2); g.rotate(a); g.drawImage(big1[side], dx - w / 2, dy - (w * R) / 2, w, w * R); g.restore(); return;
    }
    stage(g, b);
    if (b < 3) { hero(g, 205 - 25 * smooth(b / 3), 8, mix(700, 820, smooth(b / 3)), { y: mix(1100, 40, smooth((b - 0.3) / 2.6)), z: -24 }); return; }
    // half a turn on every beat
    const n = Math.min(4, Math.floor(b - 7)), t = n + (n < 4 ? back((b - 7 - n) / 0.8, 0.9) : 0); hero(g, 180 * t + 20 + 4 * Math.sin(b * 1.4), 4 * Math.cos(b), 900 + 14 * (b - 7), { z: mix(-24, 0, smooth((b - 10) / 1.2)) });
  };

  const FILMS = { wheel, wall, deal, closeups }, draw = FILMS[only];
  const [frame, fg] = blank(), [sub, sg] = blank();
  return {
    frames: Math.round(17 * BEAT * FPS), canvas: frame,
    // each frame is the average of a few moments, like a camera's shutter
    draw(i, moments = only === 'closeups' ? 5 : 9) {
      for (let m = 0; m < moments; m++) {
        const from = i / FPS / BEAT, cut = [...(only === 'closeups' ? SHOTS.map((_, n) => 3 + n / 2) : []), 7].find((c) => c > from) ?? 99;
        const b = Math.min(cut - 1e-4, (i + (m / moments) * 0.6) / FPS / BEAT); // the shutter never runs over a cut
        sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalAlpha = 1; sg.globalCompositeOperation = 'source-over';
        if (b >= 12.7) end(sg, b, draw); else draw(sg, b);
        fg.globalAlpha = 1 / (m + 1); fg.drawImage(sub, 0, 0);
      }
      const d = 1 - smooth(i / 24); if (d) { fg.globalAlpha = d; fg.fillStyle = BLACK; fg.fillRect(0, 0, W, H); }
      return frame;
    },
  };
}

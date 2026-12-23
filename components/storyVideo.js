// A square, Wrapped-style film of someone's GitHub year for X, rendered in the browser.
// The 3D card opens it, the numbers play over an animated backdrop, the card comes back and flips.
import { NAME } from './name';
import { loadFonts, loadAvatar, drawHeatmap, text, ease, rr, pct, big, INK, LONG, MONTHS, FONTS } from './drawCard';
import { makeCardRenderer } from './cardRenderer';
import { makeBackdrop, THEME as theme } from './backdrop';
import { encode, W, H } from './encode';

const hasAi = (card) => card.ai && (card.ai.c.t || card.ai.x.t);
// [scene, seconds]; AI scenes only when there is data
function plan(card) {
  const list = [['open', 2.2], ['total', 2.7], ['month', 2.3]];
  if (hasAi(card)) list.push(['hours', 2.3], ['tokens', 2.7]);
  else if (pct(card)) list.push(['claude', 2.2]);
  list.push(['card', hasAi(card) || pct(card) ? 5.0 : 3.4]);
  let t = 0;
  return list.map(([n, d]) => { const r = [n, t, t + d]; t += d; return r; });
}

export const clamp = (v) => Math.min(1, Math.max(0, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const outExpo = (t) => { t = clamp(t); return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); };

// element entrance: rises, grows a little and fades in
export function enter(g, local, delay, fn) {
  const k = outExpo((local - delay) / 0.6);
  if (k <= 0) return;
  g.save(); g.globalAlpha *= clamp(k * 1.3); g.translate(0, (1 - k) * 80); fn(); g.restore();
}

export function fit(g, s, size, maxW, weight = 600) {
  g.font = `${weight} ${size}px ${FONTS.sans}`;
  while (g.measureText(s).width > maxW && size > 40) { size -= 6; g.font = `${weight} ${size}px ${FONTS.sans}`; }
  return size;
}

// a video made on a local copy must not advertise an address nobody can open
const isLocal = (host) => /^(localhost|127\.|\[::1\])/.test(host);

// slot-machine digits: each digit rolls into place, left to right
export function roll(g, str, cx, y, size, p, { track = 0, color = INK } = {}) {
  g.font = `600 ${size}px ${FONTS.sans}`;
  const ws = [...str].map((ch) => g.measureText(ch).width + track);
  const total = ws.reduce((a, b) => a + b, 0) - track;
  let x = cx - total / 2;
  g.fillStyle = color; g.textAlign = 'left';
  [...str].forEach((ch, i) => {
    const d = ch.charCodeAt(0) - 48;
    if (d < 0 || d > 9) { g.fillText(ch, x, y); x += ws[i]; return; }
    const k = ease(Math.min(1, Math.max(0, p * 1.6 - i * 0.09)));
    const pos = k * (10 + d); // rolls through a full turn, lands on d
    g.save();
    g.beginPath(); g.rect(x - 4, y - size * 0.86, ws[i] + 8, size * 1.02); g.clip();
    const base = Math.floor(pos), frac = pos - base;
    for (const j of [0, 1]) g.fillText(String((base + j) % 10), x, y - (frac - j) * size * 1.2);
    g.restore();
    x += ws[i];
  });
}

// the 3D card on a square frame, with a shadow that narrows as it turns
export function makeStageCard(g, card, img, shadow) {
  // drawn on a larger canvas than the frame, so a close-up is never cut
  const PAD = 1.6, CS = Math.round(W * PAD);
  const r = makeCardRenderer(card, img, CS, CS, 2, 2 * Math.atan(Math.tan(0.21) * PAD));
  return {
    draw(ry, rx, dist, y = 0, alpha = 1, tilt = 0, x = 0) {
      if (alpha <= 0) return;
      r.draw(ry, rx, dist);
      const s = 4.3 / dist, wide = Math.abs(Math.cos(ry * Math.PI / 180));
      g.save(); g.globalAlpha *= alpha; g.translate(W / 2 + x, H / 2 + y); g.rotate(tilt);
      g.save(); g.filter = `blur(${Math.round(38 * s)}px)`; g.fillStyle = shadow;
      g.beginPath(); g.ellipse(0, 330 * s, (60 + 350 * wide) * s, 48 * s, 0, 0, Math.PI * 2); g.fill(); g.restore();
      g.drawImage(r.canvas, -CS / 2, -CS / 2);
      g.restore();
    },
    dispose: r.dispose,
  };
}

// With `at` (seconds) it returns one frame as a canvas instead of a video.
export async function makeStory(card, { host = 'proof of burn', onProgress, at = null } = {}) {
  const [, img] = await Promise.all([loadFonts(), loadAvatar(card.avatar)]);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const back = makeBackdrop(W, H);
  const cards = makeStageCard(g, card, img, theme.shadow);
  const renderer = { dispose() { back.dispose(); cards.dispose(); } };
  const top = Math.max(1, ...card.months);
  const ti = card.months.indexOf(top);
  const SCENES = plan(card);
  const DURATION = SCENES[SCENES.length - 1][2];
  const cx = W / 2;
  const label = (s, y, size = 50) => text(g, s, cx, y, { size, weight: 600, color: theme.mute, align: 'center' });

  const drawCard3d = cards.draw;

  const draw = (t) => {
    const [name, s0, s1] = SCENES.find(([, a, b]) => t >= a && t < b) || SCENES[SCENES.length - 1];
    const local = t - s0, len = s1 - s0;
    // the light steps back while the numbers play, and returns with the card
    const calm = smooth((t - SCENES[0][2] + 0.3) / 0.6) * (1 - smooth((t - SCENES[SCENES.length - 1][1]) / 0.8));
    back.draw(t + 4, calm);
    g.drawImage(back.canvas, 0, 0);

    const leave = name === 'card' ? 0 : smooth((local - (len - 0.28)) / 0.28);
    g.save();
    // scenes hand over with a push towards the viewer
    g.globalAlpha = 1 - leave;
    g.translate(cx, H / 2); g.scale(1 + leave * 0.16, 1 + leave * 0.16); g.translate(-cx, -H / 2);

    if (name === 'open') {
      // starts close to the card, so the first frame is already worth stopping for
      const k = outExpo(local / 1.5);
      drawCard3d(lerp(-46, 13, k) - local * 5, lerp(16, 3, k), lerp(2.7, 4.4, k), 26, 1, lerp(-0.16, 0, k));
      enter(g, local, 0.45, () => text(g, `My ${card.year} on GitHub`, cx, 178, { size: 84, weight: 600, color: theme.ink, align: 'center', track: -3 }));
    }
    if (name === 'total') {
      const n = card.total.toLocaleString('en-US');
      enter(g, local, 0, () => roll(g, n, cx, 440, fit(g, n, 330, 940), local / 1.5, { track: -12, color: theme.ink }));
      enter(g, local, 0.15, () => label('contributions', 562, 56));
      enter(g, local, 0.3, () => {
        g.fillStyle = 'rgba(255,255,255,0.95)'; rr(g, 60, 640, W - 120, 236, 34); g.fill();
        drawHeatmap(g, card, 96, 682, W - 192, { p: clamp((local - 0.35) / 1.3), labels: true });
      });
      enter(g, local, 1.1, () => label(`${card.best.toLocaleString('en-US')} on ${card.bestLabel}, ${card.streak} days in a row`, 942, 42));
    }
    if (name === 'month') {
      enter(g, local, 0, () => text(g, LONG[ti], cx, 285, { size: fit(g, LONG[ti], 190, 940), weight: 600, color: theme.ink, align: 'center', track: -7 }));
      enter(g, local, 0.12, () => label(`${top.toLocaleString('en-US')} contributions in one month`, 365));
      const bx = 70, by = 890, bw = (W - 140) / 12, maxH = 440;
      card.months.forEach((n, i) => {
        const h = Math.max(8, (n / top) * maxH * outExpo((local - 0.2 - i * 0.045) / 0.9));
        g.fillStyle = i === ti ? theme.ink : theme.track;
        rr(g, bx + i * bw + 7, by - h, bw - 14, h, Math.min(16, h / 2)); g.fill();
        text(g, MONTHS[i][0], bx + i * bw + bw / 2, by + 48, { size: 32, weight: 600, color: i === ti ? theme.ink : theme.mute, align: 'center' });
      });
    }
    if (name === 'claude') {
      const share = pct(card);
      enter(g, local, 0, () => label('Written with Claude', 340, 56));
      enter(g, local, 0.1, () => roll(g, `${share}%`, cx, 660, 360, local / 1.2, { track: -14, color: theme.ink }));
      enter(g, local, 0.25, () => label('of my commits', 760, 56));
    }
    // Claude Code against Codex, as two pills under the big number
    const split = (a, b, show, y, delay) => {
      const items = [['#d97757', 'Claude Code', a], ['#10a37f', 'Codex', b]].filter((x) => x[2]);
      const pw = items.length > 1 ? 460 : 620, gap = 20, x0 = cx - (items.length * pw + (items.length - 1) * gap) / 2;
      items.forEach(([col, who, v], i) => enter(g, local, delay + i * 0.12, () => {
        const x = x0 + i * (pw + gap);
        g.fillStyle = 'rgba(255,255,255,0.9)'; rr(g, x, y, pw, 108, 36); g.fill();
        g.fillStyle = col; g.beginPath(); g.arc(x + 48, y + 54, 13, 0, Math.PI * 2); g.fill();
        text(g, who, x + 76, y + 68, { size: 38, weight: 600 });
        text(g, show(v), x + pw - 38, y + 68, { size: 38, weight: 600, align: 'right' });
      }));
    };
    if (name === 'hours') {
      const { c, x } = card.ai;
      enter(g, local, 0, () => roll(g, (c.h + x.h).toLocaleString('en-US'), cx, 540, 380, local / 1.3, { track: -14, color: theme.ink }));
      enter(g, local, 0.15, () => label('hours with my agents', 640, 60));
      split(c.h, x.h, (v) => `${v.toLocaleString('en-US')} h`, 760, 0.45);
    }
    if (name === 'tokens') {
      const { c, x } = card.ai;
      const s = big(c.t + x.t), z = 1 + 0.05 * smooth(local / len);
      g.save(); g.translate(cx, 440); g.scale(z, z); g.translate(-cx, -440);
      enter(g, local, 0, () => roll(g, s, cx, 550, fit(g, s, 380, 960), local / 1.5, { track: -14, color: theme.ink }));
      g.restore();
      enter(g, local, 0.15, () => label('tokens burned', 650, 60));
      split(c.t, x.t, big, 770, 0.5);
    }
    if (name === 'card') {
      const k = outExpo(local / 1.1), flips = len > 4;
      const f = flips ? smooth((local - 1.7) / 0.95) : 0;
      const sway = Math.sin(local * 1.3) * 9;
      drawCard3d(lerp(-150, 0, k) + 180 * f + sway * k, lerp(-14, 3, k), lerp(6.5, 4.3, k) + Math.sin(f * Math.PI) * 0.5, 6, clamp(local / 0.2));
      enter(g, local, 0.35, () => text(g, `@${card.login}`, cx, 170, { size: fit(g, `@${card.login}`, 84, 940), weight: 600, color: theme.ink, align: 'center', track: -3 }));
      enter(g, local, 0.6, () => label(`${isLocal(host) ? NAME : host} · made by github.com/xAryes`, 970, 34));
    }
    g.restore();
  };
  if (at != null) { draw(at); renderer.dispose(); return canvas; }

  return encode(canvas, draw, DURATION, renderer, onProgress);
}

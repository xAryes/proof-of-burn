// The Wrapped: a vertical film of someone's year, 4:5, drawn in the browser. Four kinds, each with its own colour and its own numbers.
// A scene is { beats, bg, ink, draw(t, len) }. The next scene slides over the last one like a card. Everything lands on the beat, 87.4 a minute.
import { FONTS, LONG, MONTHS, big, ghMark, loadAvatar, loadFonts, prettyModel, rr, text } from './drawCard';
import { makeCardRenderer } from './cardRenderer';
import { makeBackdrop } from './backdrop';
import { NAME } from './name';

const W = 1080, H = 1350, M = 84, BEAT = 60 / 87.4;
const BLACK = '#08080a', WHITE = '#ffffff', PAPER = '#f3f2ee', BLUE = '#1c3fdc', VIOLET = '#4a23d6', LILAC = '#cbbaff', ORANGE = '#ff5a1f', LIME = '#d4f23a';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const KINDS = [
  { id: 'code', label: 'Code', color: BLUE },
  { id: 'year', label: 'Whole year', color: LIME },
  { id: 'hours', label: 'Hours', color: VIOLET, ai: true },
  { id: 'tokens', label: 'Tokens', color: ORANGE, ai: true },
];
export const hasAi = (card) => !!(card.ai && card.ai.c.t + card.ai.x.t);

const clamp = (v) => Math.min(1, Math.max(0, v)), lerp = (a, b, k) => a + (b - a) * k;
const out = (t) => { t = clamp(t); return t === 1 ? 1 : 1 - 2 ** (-10 * t); };
const inOut = (t) => { t = clamp(t); return t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2; };
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const fade = (hex, a) => hex + Math.round(clamp(a) * 255).toString(16).padStart(2, '0');
const say = (n) => n.toLocaleString('en-US');

export async function makeWrapped(card, kind = 'code') {
  const [, img] = await Promise.all([loadFonts(), loadAvatar(card.avatar)]);
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const CS = 1900, r3 = makeCardRenderer(card, img, CS, CS, 2, 2 * Math.atan(Math.tan(0.21) * CS / W)), glass = makeBackdrop(W, H);
  const ai = hasAi(card) ? card.ai : null;

  // ---------- type
  const fit = (s, size, max = W - 2 * M) => { g.font = `600 100px ${FONTS.sans}`; const w = [...s].reduce((a, ch) => a + g.measureText(ch).width / 100 - 0.045, 0); return Math.min(size, max / w); };
  // a line that comes up from behind its own baseline
  const line = (s, x, y, size, t, color, align = 'left') => {
    const k = out(t / 0.7); if (t <= 0) return;
    g.save(); g.beginPath(); g.rect(0, y - size * 0.98, W, size * 1.26); g.clip();
    text(g, s, x, y + (1 - k) * size * 1.2, { size, weight: 600, color, align, track: -0.045 * size }); g.restore();
  };
  const small = (s, y, t, color, x = M, align = 'left') => { const k = out(t / 0.6); if (t > 0) text(g, s, x, y + (1 - k) * 40, { size: 46, weight: 500, color: fade(color, k), align, track: -1 }); };
  // digits that roll into place
  const roll = (s, y, max, t, color) => {
    const size = fit(s, max), track = -0.045 * size; let x = M - size * 0.04;
    g.font = `600 ${size}px ${FONTS.sans}`; g.textAlign = 'left';
    [...s].forEach((ch, i) => {
      g.font = `600 ${size}px ${FONTS.sans}`; g.fillStyle = color;
      const w = g.measureText(ch).width + track, d = ch.charCodeAt(0) - 48, k = out((t - i * 0.06) / 1.3);
      g.save(); g.beginPath(); g.rect(x - size * 0.05, y - size * 0.8, w + size * 0.12, size * (d < 0 || d > 9 ? 1 : 0.83)); g.clip();
      if (d < 0 || d > 9) g.fillText(ch, x, y + (1 - k) * size * 1.2);
      else { const pos = k * (10 + d), b = Math.floor(pos), f = pos - b; if (k > 0) for (const j of [0, 1]) g.fillText(String((b + j) % 10), x, y - (f - j) * size * 1.2); }
      g.restore(); x += w;
    });
    return size;
  };
  // n shapes filling a box, one after the other
  const cells = (n, y, h, t, color, { round = false, on = () => true, cols } = {}) => {
    const w = W - 2 * M; let p = w / (cols || Math.max(3, Math.min(n, Math.ceil(Math.sqrt(n * w / h)))));
    while (Math.ceil(n / Math.floor(w / p + 0.001)) * p > h) p = w / (Math.floor(w / p + 0.001) + 1);
    const c = Math.floor(w / p + 0.001), s = p * 0.8, lag = 1.5 / n;
    for (let i = 0; i < n; i++) {
      const k = out((t - i * lag) / 0.45); if (k <= 0) continue;
      const x = M + (i % c) * p + s / 2, yy = y + Math.floor(i / c) * p + s / 2, q = s * k;
      g.fillStyle = on(i) ? color : fade(color, 0.15);
      if (round) { g.beginPath(); g.arc(x, yy, q / 2, 0, 7); g.fill(); } else { rr(g, x - q / 2, yy - q / 2, q, q, q * 0.2); g.fill(); }
    }
  };
  // the real card, in 3D
  const stage = (ry, rx, dist, x, y, tilt, shade = 0.4) => {
    r3.draw(ry, rx, dist); const s = 4.3 / dist, wide = Math.abs(Math.cos(ry * Math.PI / 180));
    g.save(); g.translate(W / 2 + x, H / 2 + y); g.rotate(tilt);
    g.save(); g.filter = `blur(${Math.round(34 * s)}px)`; g.fillStyle = `rgba(0,0,0,${shade})`; rr(g, -400 * wide * s, -190 * s, 800 * wide * s, 500 * s, 30); g.fill(); g.restore();
    g.drawImage(r3.canvas, -CS / 2, -CS / 2); g.restore();
  };

  // ---------- the scenes everybody has
  const open = (bg, ink, a, b, back) => ({ beats: 3, bg, ink, draw(t) {
    const k = out(t / 1.4), s = Math.min(fit(a, 176), fit(b, 176));
    stage((back ? 180 : 0) + lerp(-50, 16, k) - t * 3, lerp(20, 5, k), lerp(2.6, 3.5, k), 90, lerp(620, 300, k), -0.26);
    line(a, M - 6, 320, s, t - 0.05, ink); line(b, M - 6, 320 + s * 1.02, s, t - 0.2, ink);
  } });
  const show = (bg, ink, back) => ({ beats: 4, bg, ink, draw(t) {
    const k = out(t / 1.2), f = ai ? inOut((t - 1.15) / 0.95) : 0, end = back ? 180 : 0;
    stage(lerp(-120, 0, k) + (ai ? end + 180 * (f - 1) : 0) + (14 + Math.sin(t * 1.5) * 5) * k, lerp(-16, 4, k), lerp(6, 4.05, k) + Math.sin(f * Math.PI) * 0.45, 0, 110, -0.13);
    line("That’s my year", M - 5, 310, fit("That’s my year", 140), t - 0.1, ink);
  } });
  // the last one is the end of the 3D films: the light behind the glass, the mark, the name, where to find it
  const finish = { beats: 4, bg: BLACK, ink: WHITE, last: true, draw(t) {
    glass.draw(t * 0.8 + 5, 0.75, 0.6); g.drawImage(glass.canvas, 0, 0);
    const k = out((t - 0.2) / 0.8); g.save(); g.globalAlpha = k; g.translate(W / 2, H / 2 - 100); g.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k); g.fillStyle = WHITE; ghMark(g, -62, -100, 124); g.restore();
    line(NAME, W / 2, H / 2 + 130, 138, t - 0.3, WHITE, 'center');
    const j = out((t - 0.6) / 0.7); text(g, 'Make yours: github.com/xAryes/proof-of-burn', W / 2, H / 2 + 208 + (1 - j) * 30, { size: 38, weight: 500, color: fade(WHITE, 0.72 * j), align: 'center' });
  } };

  // ---------- what each kind is about
  const bestAt = Math.max(0, card.days.indexOf(card.best)), at = (i) => [Math.floor((i + card.firstWeekday) / 7), (i + card.firstWeekday) % 7];
  const kinds = {
    code: () => [
      open(BLUE, WHITE, 'My year', 'of code'),
      { beats: 4, bg: PAPER, ink: BLACK, draw(t) { // every day of the year, standing on the bottom edge
        const n = card.days.length, w = W / n;
        card.days.forEach((d, i) => { if (!d) return; const k = out((t - 0.15 - (i / n) * 0.9) / 0.8), h = (d / card.best) ** 0.55 * 700 * k; g.fillStyle = i === bestAt ? BLUE : BLACK; g.fillRect(i * w, H - h, Math.max(1.6, w * 0.72), h); });
        roll(say(card.total), 440, 330, t - 0.1, BLACK); small('contributions', 556, t - 0.35, BLACK);
      } },
      { beats: 4, bg: BLUE, ink: WHITE, draw(t) {
        roll(String(card.streak), 440, 340, t - 0.1, WHITE); small(card.streak === 1 ? 'day in a row' : 'days in a row', 522, t - 0.35, WHITE);
        cells(card.streak, 620, 640, t - 0.4, WHITE);
      } },
      { beats: 4, bg: BLACK, ink: WHITE, draw(t) { // from the whole year into its biggest day
        const p0 = (W - 2 * M) / 53, z = Math.exp(lerp(0, Math.log(420 / p0), inOut((t - 0.75) / 1.25))), p = p0 * z, [bc, br] = at(bestAt);
        const q = inOut((t - 0.75) / 1.25), fx = lerp(M + (bc + 0.5) * p0, W / 2, q), fy = lerp(800 + (br + 0.5) * p0, 860, q);
        g.save(); g.beginPath(); g.rect(0, 560, W, H); g.clip();
        card.days.forEach((d, i) => {
          const [c, r] = at(i), x = fx + (c - bc - 0.5) * p, y = fy + (r - br - 0.5) * p, s = p * 0.84; if (x > W || x + s < 0 || y > H || y + s < 0) return;
          const k = out((t - 0.1 - c * 0.008) / 0.5); g.fillStyle = i === bestAt ? BLUE : fade(WHITE, (d ? 0.22 + 0.68 * Math.sqrt(d / card.best) : 0.08) * k); rr(g, x, y, s, s, s * 0.16); g.fill();
        });
        const n = say(card.best), k = out((t - 1.75) / 0.5); if (k > 0) text(g, n, fx - p * 0.08, fy + 26, { size: Math.min(170, 330 / (n.length * 0.56)), weight: 600, color: fade(WHITE, k), align: 'center', track: -6 });
        g.restore(); line('My biggest day', M - 5, 310, fit('My biggest day', 140), t - 0.1, WHITE); small(card.bestLabel, 392, t - 0.35, WHITE);
      } },
      show(BLUE, WHITE), finish],
    year: () => {
      const top = card.months.indexOf(Math.max(...card.months)), week = Array(7).fill(0); card.days.forEach((d, i) => { week[(i + card.firstWeekday) % 7] += d; });
      const day = week.indexOf(Math.max(...week)), order = [1, 2, 3, 4, 5, 6, 0];
      return [
        open(LIME, BLACK, 'My whole', 'year'),
        { beats: 4, bg: BLACK, ink: WHITE, draw(t) {
          const w = W / 12; card.months.forEach((n, i) => {
            const k = out((t - 0.1 - i * 0.05) / 0.9), h = Math.max(70, (n / Math.max(1, card.months[top])) * 780) * k; g.fillStyle = i === top ? LIME : '#26262b'; g.fillRect(i * w, H - h, w + 0.6, h);
            text(g, MONTHS[i][0], i * w + w / 2, H - 24 + (1 - k) * 80, { size: 34, weight: 600, color: i === top ? BLACK : fade(WHITE, 0.6), align: 'center' });
          });
          line(LONG[top], M - 5, 310, fit(LONG[top], 150), t - 0.1, WHITE); small('my biggest month', 392, t - 0.35, WHITE);
        } },
        { beats: 4, bg: LIME, ink: BLACK, draw(t) {
          const s = `${DAYS[day]}s`; line(s, M - 5, 310, fit(s, 150), t - 0.1, BLACK); small('when I got the most done', 392, t - 0.35, BLACK);
          order.forEach((d, i) => {
            const k = out((t - 0.3 - i * 0.07) / 0.9), y = 520 + i * 112, w = Math.max(300, (W - M) * (week[d] / Math.max(1, week[day]))) * k; if (k <= 0) return;
            g.fillStyle = d === day ? BLACK : 'rgba(8,8,10,0.13)'; rr(g, -40, y, w + 40, 96, 26); g.fill(); g.save(); g.beginPath(); g.rect(0, y, w, 96); g.clip(); text(g, DAYS[d], M, y + 63, { size: 42, weight: 600, color: d === day ? LIME : BLACK, track: -1 }); g.restore();
          });
        } },
        { beats: 4, bg: PAPER, ink: BLACK, draw(t) { roll(String(card.active), 420, 320, t - 0.1, BLACK); small('days I showed up', 500, t - 0.35, BLACK); cells(card.days.length, 574, 730, t - 0.3, BLACK, { cols: 21, on: (i) => card.days[i] > 0 }); } },
        show(LIME, BLACK), finish];
    },
    hours: () => {
      const h = ai.c.h + ai.x.h, days = Math.round(h / 24), bh = ai.bh ? [...ai.bh].map(Number) : Array.from({ length: 24 }, (_, i) => (i === ai.hr ? 9 : 3)), peak = Math.max(1, ...bh);
      const when = ai.hr < 5 || ai.hr > 21 ? 'Late nights' : ai.hr < 12 ? 'Mornings' : ai.hr < 18 ? 'Afternoons' : 'Evenings', lit = new Set(ai.days);
      return [
        open(VIOLET, WHITE, 'The hours', 'I put in', true),
        { beats: 4, bg: '#0c0618', ink: LILAC, draw(t) {
          roll(say(h), 440, 340, t - 0.1, WHITE); small(days > 1 ? `hours with my agents, ${days} full days` : 'hours with my agents', 522, t - 0.35, LILAC);
          if (days > 1) cells(days, 620, 640, t - 0.4, LILAC, { round: true });
        } },
        { beats: 4, bg: LILAC, ink: '#1a0b4d', draw(t) { // a day as a clock, midnight at the top
          const cx = W / 2, cy = 885, a = 175; line(when, M - 5, 310, fit(when, 150), t - 0.1, '#1a0b4d'); small('when I worked the most', 392, t - 0.35, '#1a0b4d');
          bh.forEach((v, i) => {
            const k = out((t - 0.3 - i * 0.035) / 0.7), l = (40 + 210 * (v / peak)) * k; if (k <= 0) return;
            g.save(); g.translate(cx, cy); g.rotate((i / 24) * Math.PI * 2); g.fillStyle = i === ai.hr ? VIOLET : fade('#1a0b4d', 0.22); rr(g, -19, -a - l, 38, l, Math.min(19, l / 2)); g.fill(); g.restore();
          });
          const k = out((t - 0.9) / 0.6); text(g, `${String(ai.hr).padStart(2, '0')}:00`, cx, cy + 34 + (1 - k) * 30, { size: 100, weight: 600, color: fade('#1a0b4d', k), align: 'center', track: -5 });
        } },
        { beats: 4, bg: VIOLET, ink: WHITE, draw(t) { // a row per month
          roll(String(ai.days.length), 420, 320, t - 0.1, WHITE); small('days with my agents', 500, t - 0.35, WHITE);
          const p = (W - 2 * M - 70) / 31, q = 62; let i = 0;
          for (let m = 0; m < 12; m++) {
            const n = new Date(Date.UTC(card.year, m + 1, 0)).getUTCDate(), k0 = out((t - 0.3 - m * 0.06) / 0.5); text(g, MONTHS[m], M, 588 + m * q, { size: 28, weight: 500, color: fade(WHITE, 0.65 * k0) });
            for (let d = 0; d < n; d++, i++) { const k = out((t - 0.35 - m * 0.06 - d * 0.018) / 0.4); if (k <= 0) continue; const on = lit.has(i), r = (on ? 11.5 : 4) * k; g.fillStyle = on ? WHITE : fade(WHITE, 0.35); g.beginPath(); g.arc(M + 70 + (d + 0.5) * p, 579 + m * q, r, 0, 7); g.fill(); }
          }
        } },
        show(VIOLET, WHITE, true), finish];
    },
    tokens: () => {
      const { c, x } = ai, all = c.t + x.t, model = prettyModel(c.t >= x.t ? c.mod : x.mod);
      const two = [['Claude Code', c.t, '#d97757'], ['Codex', x.t, '#10a37f']].filter((v) => v[1]).sort((a, b) => b[1] - a[1]);
      const list = [
        open(ORANGE, BLACK, 'The tokens', 'I burned', true),
        { beats: 4, bg: BLACK, ink: WHITE, draw(t) { // the glass of the 3D films, on fire
          glass.draw(9 + t * 1.6, 0, 0.6); g.save(); g.filter = 'contrast(1.35) brightness(1.7)'; g.drawImage(glass.canvas, 0, 0); g.restore();
          g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = ORANGE; g.fillRect(0, 0, W, H); g.restore();
          roll(big(all), 740, 340, t - 0.1, WHITE); small('tokens burned', 822, t - 0.35, WHITE); small(`${say(c.m + x.m)} replies from my agents`, H - M, t - 0.7, WHITE);
        } },
        { beats: 4, bg: PAPER, ink: BLACK, draw(t) { // two circles, their areas are the tokens
          const [a, b] = two; line(a[0], M - 5, 310, fit(a[0], 140), t - 0.1, BLACK); small(b ? `did ${Math.round((100 * a[1]) / all)}% of it` : 'did all of it', 392, t - 0.35, BLACK);
          const ra = 370, k = out((t - 0.25) / 1), cx = W / 2 - (b ? 60 : 0), cy = 900; g.fillStyle = a[2]; g.beginPath(); g.arc(cx, cy, ra * k, 0, 7); g.fill(); text(g, big(a[1]), cx, cy + 50, { size: 150 * Math.max(0.01, k), weight: 600, color: WHITE, align: 'center', track: -7 });
          if (b) {
            const rb = ra * Math.sqrt(b[1] / a[1]), j = out((t - 0.7) / 0.8), an = -0.72, d = ra + rb * 0.86, bx = Math.min(W - 24 - rb, cx + Math.cos(an) * d), by = cy + Math.sin(an) * d; g.lineWidth = 14; g.strokeStyle = PAPER; g.fillStyle = b[2]; g.beginPath(); g.arc(bx, by, rb * j, 0, 7); g.fill(); g.stroke();
            if (rb > 60) text(g, big(b[1]), bx, by + rb * 0.13, { size: rb * 0.42 * Math.max(0.01, j), weight: 600, color: WHITE, align: 'center', track: -1 });
            small(rb > 60 ? b[0] : `${b[0]} ${big(b[1])}`, by - rb - 30, t - 0.9, BLACK, Math.min(bx, W - M - 60), rb > 60 ? 'center' : 'right');
          }
        } },
      ];
      if (model) list.push({ beats: 4, bg: BLACK, ink: WHITE, draw(t) { // its name, in rows that pass each other
        const size = 200, word = `${model}   `; g.font = `600 ${size}px ${FONTS.sans}`; const w = g.measureText(word).width - 0.03 * size * word.length;
        for (let i = 0; i < 5; i++) {
          const k = out((t - 0.1 - Math.abs(i - 2) * 0.08) / 0.8), s = i % 2 ? 1 : -1, x0 = -w + ((((s * t * 90 + i * 260) % w) + w) % w); if (k <= 0) continue;
          for (let x1 = x0; x1 < W; x1 += w) text(g, word, x1, 560 + i * 185, { size, weight: 600, color: i === 2 ? ORANGE : fade(WHITE, 0.13 * k), track: -0.03 * size });
        }
        small('my favourite model', 260, t - 0.35, WHITE);
      } });
      return [...list, show(ORANGE, BLACK, true), finish];
    },
  };
  if (!kinds[kind] || (KINDS.find((k) => k.id === kind).ai && !ai)) throw new Error(`No ${kind} Wrapped for this card`);
  const scenes = kinds[kind](); let end = 0; for (const s of scenes) { s.from = end; end += s.beats * BEAT; s.to = end; }

  const paint = (s, t) => {
    g.fillStyle = s.bg; g.fillRect(0, 0, W, H); s.draw(t - s.from, s.beats * BEAT);
    if (!s.last) { g.fillStyle = s.ink; ghMark(g, M, 68, 52); text(g, `@${card.login}`, W - M, 107, { size: 36, weight: 500, color: s.ink, align: 'right' }); }
  };
  const draw = (t) => {
    t = Math.min(t, end - 1e-4); const i = scenes.findIndex((s) => t < s.to), s = scenes[i], k = i ? inOut((t - s.from + 0.12) / 0.7) : 1;
    if (k >= 1) return paint(s, t);
    paint(scenes[i - 1], t); const a = (i % 2 ? -24 : 24) * Math.PI / 180;
    g.save(); g.translate(W / 2, H / 2); g.rotate(a); rr(g, -1400, -1150 + (1 - k) * 2250, 2800, 3600, 120); g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 90; g.fillStyle = s.bg; g.fill(); g.restore(); g.clip(); g.rotate(-a); g.translate(-W / 2, -H / 2);
    paint(s, t); g.restore();
  };
  // a still of each scene, once everything has landed
  const stills = scenes.filter((s) => !s.last).map((s) => s.to - 0.2);
  return { canvas, draw, duration: end, stills, dispose() { r3.dispose(); glass.dispose(); } };
}

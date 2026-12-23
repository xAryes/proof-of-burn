// The Wrapped: a vertical film of someone's year, 4:5, drawn in the browser. Four kinds, each with its own colour and its own numbers.
// A scene is { beats, bg, ink, draw(t, len) }. The next scene slides over the last one like a card. Everything lands on the beat: 87.4 a minute, or the tempo of your song.
import { FONTS, LONG, MONTHS, ghMark, loadAvatar, loadFonts, prettyModel, rr, say, text } from './drawCard';
import { makeCardRenderer } from './cardRenderer';
import { makeBackdrop } from './backdrop';
import { NAME } from './name';

const W = 1080, H = 1350, M = 84;
const BLACK = '#08080a', WHITE = '#ffffff', PAPER = '#f3f2ee', BLUE = '#1c3fdc', VIOLET = '#4a23d6', LILAC = '#cbbaff', ORANGE = '#ff5a1f', LIME = '#d4f23a', GREEN = '#2fd07f';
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
const near = (n) => (n >= 1e9 ? `${Math.round(n / 1e9)}B` : n >= 1e6 ? `${Math.round(n / 1e6)}M` : say(n)); // whole numbers only

export async function makeWrapped(card, kind = 'code', BEAT = 60 / 87.4) {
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
  // up to three facts side by side, on the bottom edge
  const facts = (list, t, color, y = H - 128) => {
    const l = list.filter(Boolean).slice(0, 3), w = (W - 2 * M) / 3;
    l.forEach(([v, name], i) => {
      const k = out((t - i * 0.12) / 0.6), x = M + i * w; if (k <= 0) return; g.fillStyle = fade(color, 0.25); g.fillRect(x, y - 66, (w - 28) * k, 2);
      g.save(); g.globalAlpha = k; text(g, v, x - 2, y + 10 + (1 - k) * 30, { size: 62, weight: 600, color, track: -2.6 }); text(g, name, x, y + 60 + (1 - k) * 30, { size: 31, weight: 500, color: fade(color, 0.7) }); g.restore();
    });
  };
  // the year goes by, week after week: what is past gets narrower, and the scale follows the biggest week so far. Then the biggest day gets its name.
  // returns how much of the total has gone by, so a counter can run along
  const PASS = 2.5;
  const weeks = (day, base, h, t, ink, hot, label) => {
    const col = []; day.forEach((n, i) => { const [c] = at(i); (col[c] ||= []).push([n, i]); });
    const n = col.length, u = clamp(t / PASS), head = (n + 2.4) * (0.75 * u + 0.25 * u * u * (3 - 2 * u)), grown = col.map((_, c) => out(clamp((head - c) / 2.2))), sum = col.map((c) => c.reduce((a, [v]) => a + v, 0));
    const mx = Math.max(Math.max(...sum) * 0.02, 1, ...sum.map((v, c) => v * grown[c])), p = (W - 2 * M) / Math.max(9, Math.min(n, head + 0.6)), wide = p * (p > 40 ? 0.86 : 0.74), top = day.indexOf(Math.max(...day)); let tag = null;
    col.forEach((c, x) => {
      const k = grown[x], px = M + x * p; if (px > W - M + 2) return; let y = base; g.fillStyle = fade(ink, 0.16 * (x <= head ? 1 : 0)); rr(g, px, base + 8, wide, 5, 2); g.fill();
      c.forEach(([v, i], j) => {
        const full = (v / mx) * h * k, q = full - Math.min(4, 1.5 + p * 0.04); y -= full; if (q <= 0.4) return;
        g.fillStyle = ink; rr(g, px, y, wide, q, Math.min(10, q / 2, wide / 4)); g.fill(); if (i === top) tag = [px + wide / 2, y + q / 2];
      });
    });
    let last = -1; day.forEach((_, i) => { const d = new Date(Date.UTC(card.year, 0, 1 + i)), m = d.getUTCMonth(), c = at(i)[0]; if (m === last) return; last = m; const x = M + c * p; if (c < head && x < W - M - 10) text(g, p > 28 ? MONTHS[m] : MONTHS[m][0], x, base + 54, { size: 28, weight: 500, color: fade(ink, 0.65 * smooth((head - c) / 1.5)) }); });
    const k = out((t - PASS) / 0.5);
    if (tag && k > 0) {
      const d = new Date(Date.UTC(card.year, 0, 1 + top)), words = `${label}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; g.font = `600 34px ${FONTS.sans}`; const w = g.measureText(words).width + 48, left = tag[0] > W / 2, x0 = left ? tag[0] - 26 - w : tag[0] + 26, dx = (left ? 1 : -1) * (1 - k) * 40;
      g.save(); g.globalAlpha = k; g.fillStyle = hot; rr(g, x0 + dx, tag[1] - 33, w, 66, 18); g.fill(); g.fillRect(left ? tag[0] - 26 : tag[0], tag[1] - 2, 26, 4); text(g, words, x0 + 24 + dx, tag[1] + 12, { size: 34, weight: 600, color: WHITE }); g.restore();
    }
    const all = sum.reduce((a, v) => a + v, 0) || 1; return u >= 1 ? 1 : sum.reduce((a, v, c) => a + v * clamp(head - c), 0) / all;
  };
  // a running number. Digits keep the same width, so it does not shake
  const count = (s, final, y, max, t, color, still) => { if (t <= 0) return; const k = out(t / 0.6), e = inOut(still / 0.4), digit = () => Math.max(...[...'0123456789'].map((c) => g.measureText(c).width)) - 0.045 * size; let size = fit(final, max); g.font = `600 ${size}px ${FONTS.sans}`; const full = [...final].reduce((a, ch) => a + (/\d/.test(ch) ? digit() : g.measureText(ch).width - 0.045 * size), 0); size *= Math.min(1, (W - 2 * M) / full); g.font = `600 ${size}px ${FONTS.sans}`; const dw = digit(); let x = M - size * 0.04; g.save(); g.beginPath(); g.rect(0, y - size * 0.85, W, size * 1.1); g.clip(); [...s].forEach((ch) => { const d = /\d/.test(ch), w = g.measureText(ch).width, room = d ? lerp(dw, w - 0.045 * size, e) : w - 0.045 * size; text(g, ch, x + (d ? (room + 0.045 * size - w) / 2 : 0), y + (1 - k) * size, { size, weight: 600, color }); x += room; }); g.restore(); };
  // a list where the length of each line is its number
  const rows = (list, y, t, ink, hot, inkHot) => {
    const mx = Math.max(1, ...list.map((l) => l[1])), p = Math.min(200, (H - M - y) / list.length);
    list.forEach(([name, n, show], i) => {
      const k = out((t - i * 0.1) / 0.8), w = Math.max(16, (W - 2 * M) * (n / mx)) * k, yy = y + i * p; if (k <= 0) return;
      g.save(); g.beginPath(); g.rect(0, yy - 4, W, p); g.clip();
      text(g, name, M, yy + 52 + (1 - k) * 60, { size: 42, weight: 500, color: ink }); text(g, show ?? say(Math.round(n * k)), W - M, yy + 58 + (1 - k) * 60, { size: 68, weight: 600, color: ink, align: 'right', track: -3 });
      g.fillStyle = fade(ink, 0.12); rr(g, M, yy + 86, W - 2 * M, 34, 10); g.fill(); g.fillStyle = i ? fade(ink, 0.55) : hot; rr(g, M, yy + 86, w, 34, Math.min(10, w / 2)); g.fill(); g.restore();
    });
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
  const gone = Math.max(1, (card.days.reduce((a, n, i) => (n ? i : a), 0) + 1) / 7); // weeks so far
  const gh = card.coauth || {}, shipped = () => {
    const list = [['Commits', gh.all], ['Pull requests', gh.prs], ['Merged', gh.merged], ['Commits with Claude', gh.claude]].filter((l) => l[1]).sort((a, b) => b[1] - a[1]);
    return list.length > 1 && { beats: 4, bg: BLACK, ink: WHITE, draw(t) { line('What I shipped', M - 5, 310, fit('What I shipped', 140), t - 0.1, WHITE); rows(list, 440, t - 0.3, WHITE, BLUE);
      if (list.length < 4) facts([gh.all && [say(Math.round(gh.all / gone)), 'commits a week'], gh.prs && [say(Math.round(gh.prs / gone)), 'PRs a week'], gh.prs && gh.merged && [`${Math.round((100 * gh.merged) / gh.prs)}%`, 'merged']], t - 0.9, WHITE); } };
  };
  // both tools together
  const both = ai && { s: ai.c.s + ai.x.s, m: ai.c.m + ai.x.m, u: ai.c.u + ai.x.u, l: Math.max(ai.c.l || 0, ai.x.l || 0) / 10, k: [0, 1, 2].map((i) => (ai.c.k?.[i] || 0) + (ai.x.k?.[i] || 0)), usd: [ai.c, ai.x].some((x) => x.t && !x.usd) ? 0 : ai.c.usd + ai.x.usd };
  const hour = (n) => (n >= 10 ? Math.round(n) : n.toFixed(1)) + ' h';
  const kinds = {
    code: () => [
      open(BLUE, WHITE, 'My year', 'of code'),
      { beats: 7, bg: PAPER, ink: BLACK, draw(t) { // the whole year, week by week
        const f = weeks(card.days, 1030, 420, t - 0.3, BLACK, BLUE, say(card.best));
        facts([[String(Math.round(card.total / Math.max(1, card.active))), 'on an active day'], [String(card.active), 'days active'], [LONG[card.months.indexOf(Math.max(...card.months))], 'biggest month']], t - 2.9, BLACK);
        count(say(Math.round(card.total * f)), say(card.total), 440, 310, t - 0.1, BLACK, t - 0.3 - PASS); small('contributions', 556, t - 0.35, BLACK);
      } },
      shipped(),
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
          const k = out((t - 0.1 - c * 0.008) / 0.5); g.fillStyle = i === bestAt ? BLUE : fade(WHITE, (d ? 0.34 : 0.08) * k); rr(g, x, y, s, s, s * 0.16); g.fill();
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
          line(LONG[top], M - 5, 310, fit(LONG[top], 150), t - 0.1, WHITE); small(`my biggest month, ${say(card.months[top])} contributions`, 392, t - 0.35, WHITE);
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
          if (days > 1) cells(days, 620, 500, t - 0.4, LILAC, { round: true });
          facts([[say(both.s), 'sessions'], both.l > 0 && [hour(both.l), 'longest session'], [say(both.m), 'replies']], t - 0.9, WHITE);
        } },
        both.s > 1 && { beats: 4, bg: VIOLET, ink: WHITE, draw(t) { // one dot per session, or per ten when there are thousands
          const one = both.s > 1500 ? 10 : 1; roll(say(both.s), 440, 340, t - 0.1, WHITE); small(one > 1 ? 'sessions, ten per dot' : 'sessions, one per dot', 522, t - 0.35, WHITE);
          cells(Math.ceil(both.s / one), 610, 500, t - 0.4, WHITE, { round: true });
          facts([[h / both.s >= 1 ? hour(h / both.s) : `${Math.round((60 * h) / both.s)} min`, 'each, on average'], [say(Math.round(both.m / both.s)), 'replies in each'], both.u > 0 && [say(both.u), 'tools used']], t - 0.9, WHITE);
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
        { beats: 7, bg: BLACK, ink: WHITE, draw(t) { // the whole number, dark, then the fire climbs through the glass, rib by rib
          const parts = say(all).split('\u2004'), rowsOf = parts.length < 3 ? [parts] : [parts.slice(0, -2), parts.slice(-2)], lines = rowsOf.map((l) => l.join('\u2004')), size = Math.min(...lines.map((l) => fit(l, 330))), base = 790;
          const words = (color) => { lines.forEach((l, i) => { const y = base - (lines.length - 1 - i) * size * 0.9, k = out((t - 0.1 - i * 0.1) / 0.7); g.save(); g.beginPath(); g.rect(0, y - size * 0.8, W, size * 0.86); g.clip(); text(g, l, M - size * 0.04, y + (1 - k) * size, { size, weight: 600, color, track: -0.045 * size }); g.restore(); }); };
          words('#2b2b31');
          const ribs = 27, w = W / ribs, q = clamp((t - 0.45) / 1.9), top = Array.from({ length: ribs }, (_, i) => { const lag = 0.5 + 0.5 * Math.sin(i * 1.7) * Math.sin(i * 0.61 + 1); return H - (H + 60) * inOut((q * 1.35 - lag * 0.35)) - (q > 0 && q < 1 ? 14 * Math.sin(t * 9 + i * 2.3) : 0); });
          g.save(); g.beginPath(); top.forEach((y, i) => g.rect(i * w, y, w + 0.6, H - y + 1)); g.clip();
          glass.draw(9 + t * 1.6, 0, 0.6); g.save(); g.filter = 'contrast(1.35) brightness(1.7)'; g.drawImage(glass.canvas, 0, 0); g.restore();
          g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = ORANGE; g.fillRect(0, 0, W, H); g.restore();
          if (q < 1) { g.save(); g.globalCompositeOperation = 'lighter'; top.forEach((y, i) => { const f = g.createLinearGradient(0, y, 0, y + 300); f.addColorStop(0, '#ffb35c'); f.addColorStop(0.12, '#ff5a1fb0'); f.addColorStop(1, '#ff5a1f00'); g.fillStyle = f; g.fillRect(i * w, y, w + 0.6, 300); }); g.restore(); }
          words(WHITE); g.restore();
          small('tokens burned', base + 86, t - 0.35, WHITE);
          facts([[near(Math.round(all / Math.max(1, ai.days.length))), 'a day'], [say(both.s), 'sessions'], both.u > 0 ? [say(both.u), 'tools used'] : [say(both.m), 'replies']], t - 2.2, WHITE);
        } },
        both.usd >= 10 && { beats: 5, bg: GREEN, ink: BLACK, draw(t) { // the same tokens at API prices, in bills
          const note = [1, 10, 100, 1000, 10000].find((n) => both.usd / n <= 400) || 1e5, n = Math.max(1, Math.round(both.usd / note)); let c = 4; while (Math.ceil(n / c) * ((W - 2 * M) / c) * 0.5 > 500) c++;
          const p = (W - 2 * M) / c, bw = p * 0.86, bh = p * 0.4;
          roll(`$${say(both.usd)}`, 440, 300, t - 0.1, BLACK); small('what it would cost at API prices', 526, t - 0.35, BLACK);
          for (let i = 0; i < n; i++) { const k = out((t - 0.5 - (i / n) * 1.5) / 0.4); if (k <= 0) continue; const x = M + (i % c) * p, y = 600 + Math.floor(i / c) * p * 0.5 - (1 - k) * 160; g.save(); g.globalAlpha = Math.min(1, k * 1.5); g.fillStyle = BLACK; rr(g, x, y, bw, bh, Math.min(10, bh * 0.16)); g.fill(); g.fillStyle = GREEN; g.beginPath(); g.arc(x + bw / 2, y + bh / 2, bh * 0.26, 0, 7); g.fill(); g.restore(); }
          facts([[`$${say(note)}`, 'per bill'], [`$${say(Math.max(1, Math.round(both.usd / Math.max(1, ai.days.length))))}`, 'a day'], [`$${say(Math.max(1, Math.round(both.usd / Math.max(1, both.s))))}`, 'a session']], t - 1.6, BLACK);
        } },
        { beats: 4, bg: PAPER, ink: BLACK, draw(t) { // two circles, their areas are the tokens
          const [a, b] = two; line(a[0], M - 5, 310, fit(a[0], 140), t - 0.1, BLACK); small(b ? `did ${Math.round((100 * a[1]) / all)}% of it` : 'did all of it', 392, t - 0.35, BLACK);
          const ra = 370, k = out((t - 0.25) / 1), cx = W / 2 - (b ? 60 : 0), cy = 900; g.fillStyle = a[2]; g.beginPath(); g.arc(cx, cy, ra * k, 0, 7); g.fill(); text(g, near(a[1]), cx, cy + 50, { size: 150 * Math.max(0.01, k), weight: 600, color: WHITE, align: 'center', track: -7 });
          if (b) {
            const rb = ra * Math.sqrt(b[1] / a[1]), j = out((t - 0.7) / 0.8), an = -0.72, d = ra + rb * 0.86, bx = Math.min(W - 24 - rb, cx + Math.cos(an) * d), by = cy + Math.sin(an) * d; g.lineWidth = 14; g.strokeStyle = PAPER; g.fillStyle = b[2]; g.beginPath(); g.arc(bx, by, rb * j, 0, 7); g.fill(); g.stroke();
            if (rb > 60) text(g, near(b[1]), bx, by + rb * 0.13, { size: rb * 0.42 * Math.max(0.01, j), weight: 600, color: WHITE, align: 'center', track: -1 });
            small(rb > 60 ? b[0] : `${b[0]} ${near(b[1])}`, by - rb - 30, t - 0.9, BLACK, Math.min(bx, W - M - 60), rb > 60 ? 'center' : 'right');
          }
        } },
      ];
      const mix = {}; for (const [m, n] of [...(c.ms || []), ...(x.ms || [])]) { const k = prettyModel(m); mix[k] = (mix[k] || 0) + n; }
      const used = Object.entries(mix).sort((p, q) => q[1] - p[1]).slice(0, 4), sum = used.reduce((p, q) => p + q[1], 0);
      const fav = used[0]?.[0] || model;
      if (fav) list.push({ beats: 4, bg: BLACK, ink: WHITE, draw(t) {
        line(fav, M - 5, 310, fit(fav, 150), t - 0.1, WHITE); small('my favourite model', 392, t - 0.35, WHITE);
        if (used.length > 1) return rows(used.map(([m, n]) => [m, n, n / sum < 0.01 ? '<1%' : `${Math.round((100 * n) / sum)}%`]), 520, t - 0.3, WHITE, ORANGE);
        const size = 200, word = `${fav}   `; g.font = `600 ${size}px ${FONTS.sans}`; const w = g.measureText(word).width - 0.03 * size * word.length; // alone: its name, in rows that pass each other
        for (let i = 0; i < 4; i++) { const k = out((t - 0.1 - i * 0.08) / 0.8), x0 = -w + ((((((i % 2 ? 1 : -1) * t * 90 + i * 260) % w) + w) % w)); if (k > 0) for (let x1 = x0; x1 < W; x1 += w) text(g, word, x1, 690 + i * 185, { size, weight: 600, color: i === 1 ? ORANGE : fade(WHITE, 0.13 * k), track: -0.03 * size }); }
      } });
      // everything on one slip of paper, coming out of the printer
      const slip = [['Commits', gh.all && say(gh.all)], ['Pull requests', gh.prs && say(gh.prs)], ['Sessions', say(both.s)], ['Hours', say(c.h + x.h)], ['Longest session', both.l > 0 && hour(both.l)], ['Replies', say(both.m)], ['Tools used', both.u > 0 && say(both.u)], ['Claude Code', c.t > 0 && say(c.t)], ['Codex', x.t > 0 && say(x.t)], ['Written by agents', both.k[1] > 0 && say(both.k[1])], ['Read from the cache', both.k[2] > 0 && say(both.k[2])], ['At API prices', both.usd >= 10 && `$${say(both.usd)}`]].filter((l) => l[1]);
      list.push({ beats: 5, bg: ORANGE, ink: BLACK, draw(t) {
        const w = 780, pad = 54, step = Math.min(59, 650 / slip.length), h = 190 + slip.length * step + 272, x0 = (W - w) / 2, n = slip.length + 3, q = clamp((t - 0.15) / 2) * n, f = Math.floor(q), y1 = 150 + h * Math.min(1, (f + out((q - f) * 1.6)) / n), y0 = y1 - h;
        g.save(); g.beginPath(); g.rect(0, 150, W, H); g.clip(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 60; g.shadowOffsetY = 24; g.fillStyle = WHITE;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + w, y0); for (let i = 26; i >= 0; i--) g.lineTo(x0 + (w * i) / 26, y1 - (i % 2 ? 16 : 0)); g.closePath(); g.fill(); g.shadowColor = 'transparent';
        text(g, NAME, x0 + pad, y0 + 92, { size: 58, weight: 600, color: BLACK, track: -2.4 }); text(g, `@${card.login}`, x0 + pad, y0 + 138, { size: 32, weight: 500, color: fade(BLACK, 0.6) });
        slip.forEach(([a, v], i) => { const y = y0 + 212 + i * step; text(g, a, x0 + pad, y, { size: 36, weight: 500, color: BLACK }); text(g, v, x0 + w - pad, y, { size: 36, weight: 600, color: BLACK, align: 'right', track: -0.5 }); });
        const y = y0 + 212 + slip.length * step; g.fillStyle = BLACK; g.fillRect(x0 + pad, y - 30, w - 2 * pad, 3); text(g, 'Tokens burned', x0 + pad, y + 22, { size: 36, weight: 600, color: BLACK }); const s = fit(say(all), 104, w - 2 * pad); text(g, say(all), x0 + pad - 4, y + 34 + s * 0.8, { size: s, weight: 600, color: ORANGE, track: -0.045 * s });
        const bars = card.days.slice(0, 364), bw = (w - 2 * pad) / 91; for (let i = 0; i < 91; i++) { const v = bars[i * 4] + bars[i * 4 + 1] + bars[i * 4 + 2] + bars[i * 4 + 3]; g.fillStyle = BLACK; if (v) g.fillRect(x0 + pad + i * bw, y + 146, Math.max(1.5, bw * Math.min(0.9, 0.2 + Math.sqrt(v / (card.best * 1.5)))), 50); }
        g.restore(); g.fillStyle = BLACK; rr(g, x0 - 34, 138, w + 68, 18, 9); g.fill();
      } });
      return [...list, show(ORANGE, BLACK, true), finish];
    },
  };
  if (!kinds[kind] || (KINDS.find((k) => k.id === kind).ai && !ai)) throw new Error(`No ${kind} Wrapped for this card`);
  const scenes = kinds[kind]().filter(Boolean); let end = 0; for (const s of scenes) { s.from = end; end += s.beats * BEAT; s.to = end; }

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

// Your own song under the Wrapped: finds its tempo and its drop, so the scenes change on its beats. Nothing leaves the browser.
const RATE = 48000, HOP = 512, FPS = RATE / HOP;
export const LEAD = 3; // beats before the second scene, where the drop lands

export async function readSong(bytes, name = '') {
  const buffer = await new OfflineAudioContext(2, RATE, RATE).decodeAudioData(bytes);
  const l = buffer.getChannelData(0), r = buffer.getChannelData(buffer.numberOfChannels > 1 ? 1 : 0), n = Math.floor(l.length / HOP);
  if (n < FPS * 5) throw new Error('This song is too short');
  // loudness of each hop, and how much it rises: once for the whole sound, once for the bass
  const loud = new Float64Array(n), rise = new Float64Array(n); let low = 0, a0 = 0, b0 = 0;
  for (let i = 0; i < n; i++) {
    let e = 0, b = 0; for (let j = i * HOP; j < (i + 1) * HOP; j++) { const v = (l[j] + r[j]) / 2; low += (v - low) * 0.02; e += v * v; b += low * low; }
    loud[i] = Math.sqrt(e / HOP); const a1 = Math.log(1e-4 + loud[i]), b1 = Math.log(1e-4 + Math.sqrt(b / HOP)); if (i) rise[i] = Math.max(0, a1 - a0) + Math.max(0, b1 - b0); a0 = a1; b0 = b1;
  }
  const mean = rise.reduce((a, v) => a + v, 0) / n; for (let i = 0; i < n; i++) rise[i] -= mean;
  // tempo: the spacing at which the rises repeat best, between 52 and 104 beats a minute
  const lags = Math.min(n - 1, Math.ceil(FPS * 60 / 52 * 16) + 2), ac = new Float64Array(lags); for (let k = 1; k < lags; k++) { let s = 0; for (let i = k; i < n; i++) s += rise[i] * rise[i - k]; ac[k] = s / (n - k); }
  const near = (x) => { const i = Math.floor(x), f = x - i; return i + 1 < lags ? ac[i] * (1 - f) + ac[i + 1] * f : 0; };
  let bpm = 87.4, best = -Infinity; for (let v = 52; v < 104; v += 0.05) { const p = FPS * 60 / v, s = (near(p / 4) + near(p / 2) * 2 + near(p) * 2 + near(p * 4) * 3 + near(p * 16)) * Math.exp(-0.5 * (Math.log2(v / 84) / 0.4) ** 2); if (s > best) { best = s; bpm = v; } }
  const about = bpm; best = -Infinity; for (let v = about - 0.5; v <= about + 0.5; v += 0.02) { const s = near(FPS * 60 / v * 16) + near(FPS * 60 / v * 8); if (s > best) { best = s; bpm = v; } }
  const beat = 60 / bpm;
  // the drop: where it gets loudest compared with just before
  const sum = new Float64Array(n + 1); for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + loud[i];
  const avg = (a, b) => (sum[b] - sum[a]) / (b - a), from = Math.ceil(LEAD * beat * FPS) + 1, to = n - Math.ceil(28 * FPS); let drop = from, top = -Infinity;
  for (let i = from; i < Math.max(from + 1, to); i++) { const s = avg(i, Math.min(n, i + Math.round(6 * FPS))) - avg(Math.max(0, i - Math.round(2 * FPS)), i); if (s > top) { top = s; drop = i; } }
  // on the beat: the offset that catches the most rises in the 16 beats around it
  let shift = 0, hit = -Infinity; for (let o = -beat / 2; o < beat / 2; o += 0.005) { let s = 0; for (let k = -4; k < 12; k++) { const i = Math.round(drop + (o + k * beat) * FPS); for (const j of [-1, 0, 1]) s += rise[i + j] || 0; } if (s > hit) { hit = s; shift = o; } }
  return { name, buffer, beat, start: Math.max(0, drop / FPS + shift - LEAD * beat) };
}

// the part under the film, with soft ends, always about as loud
export function cutSong(song, start, seconds) {
  const n = Math.round(seconds * RATE), a = Math.round(start * RATE), out = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: RATE }); let peak = 0.001, power = 0;
  for (const c of [0, 1]) {
    const x = song.buffer.getChannelData(Math.min(c, song.buffer.numberOfChannels - 1)), y = out.getChannelData(c);
    for (let i = 0; i < n; i++) { y[i] = (x[a + i] || 0) * Math.min(1, i / (0.25 * RATE), (n - i) / (1.4 * RATE)); peak = Math.max(peak, Math.abs(y[i])); power += y[i] * y[i]; }
  }
  const gain = Math.min(0.8 / peak, 0.16 / Math.sqrt(power / (2 * n) + 1e-9)); for (const c of [0, 1]) { const y = out.getChannelData(c); for (let i = 0; i < n; i++) y[i] *= gain; }
  return out;
}

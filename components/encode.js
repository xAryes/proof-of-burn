// Canvas animation -> MP4, in the browser. WebCodecs + mp4-muxer (faster than real time);
// falls back to recording the canvas with MediaRecorder.
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

export const FPS = 60;
const BITRATE = 16e6;

// sound as AAC, or Opus where the browser has no AAC
async function soundCodec() {
  if (typeof AudioEncoder === 'undefined') return null;
  for (const [codec, name] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) { const c = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 }, s = await AudioEncoder.isConfigSupported(c).catch(() => null); if (s?.supported) return [c, name]; }
  return null;
}

// audio: an AudioBuffer as long as the film, or nothing
export async function encode({ canvas, draw, duration: DURATION }, onProgress, audio) {
  const total = Math.round(DURATION * FPS), W = canvas.width, H = canvas.height;
  try {
    if (typeof VideoEncoder === 'undefined') throw new Error('no webcodecs');
    const codecs = ['avc1.640033', 'avc1.640032', 'avc1.4d0033', 'avc1.42003e'];
    let codec = null;
    for (const c of codecs) {
      const s = await VideoEncoder.isConfigSupported({ codec: c, width: W, height: H, bitrate: BITRATE, framerate: FPS }).catch(() => null);
      if (s && s.supported) { codec = c; break; }
    }
    if (!codec) throw new Error('no avc');
    const sound = audio && await soundCodec(); if (audio && !sound) throw new Error('no audio encoder');
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: FPS }, ...(sound ? { audio: { codec: sound[1], numberOfChannels: 2, sampleRate: 48000 } } : {}), fastStart: 'in-memory' });
    let failed = null;
    if (sound) {
      const ae = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (e) => { failed = e; } }); ae.configure(sound[0]);
      for (let i = 0; i < audio.length; i += 4800) {
        const n = Math.min(4800, audio.length - i), data = new Float32Array(n * 2); for (const c of [0, 1]) data.set(audio.getChannelData(c).subarray(i, i + n), c * n);
        const d = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / 48000), data }); ae.encode(d); d.close();
      }
      await ae.flush(); ae.close();
    }
    const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { failed = e; } });
    enc.configure({ codec, width: W, height: H, bitrate: BITRATE, framerate: FPS, avc: { format: 'avc' } });
    for (let i = 0; i < total; i++) {
      if (failed) throw failed;
      draw(i / FPS);
      const vf = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      enc.encode(vf, { keyFrame: i % (FPS * 2) === 0 });
      vf.close();
      if (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 0));
      if (i % 6 === 0) { onProgress && onProgress(i / total); await new Promise((r) => setTimeout(r, 0)); }
    }
    await enc.flush();
    muxer.finalize();
    return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
  } catch (e) {
    // fallback: record in real time
    const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t)) || '';
    const stream = canvas.captureStream(FPS); let ctx = null, src = null;
    if (audio) { ctx = new AudioContext(); const to = ctx.createMediaStreamDestination(); src = ctx.createBufferSource(); src.buffer = audio; src.connect(to); stream.addTrack(to.stream.getAudioTracks()[0]); }
    const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: BITRATE });
    const chunks = [];
    rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
    const stopped = new Promise((r) => { rec.onstop = r; });
    draw(0); rec.start(); src?.start();
    const t0 = performance.now();
    await new Promise((resolve) => {
      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        draw(Math.min(t, DURATION - 0.001));
        onProgress && onProgress(Math.min(1, t / DURATION));
        if (t < DURATION) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
    rec.stop(); await stopped; ctx?.close();
    const type = (mimeType || 'video/webm').split(';')[0];
    return { blob: new Blob(chunks, { type }), ext: type === 'video/mp4' ? 'mp4' : 'webm' };
  }
}

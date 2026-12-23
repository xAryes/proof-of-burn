// Canvas animation -> MP4, in the browser. WebCodecs + mp4-muxer (faster than real time);
// falls back to recording the canvas with MediaRecorder.
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

export const W = 1080, H = 1080, FPS = 60;
const BITRATE = 16e6;

export async function encode(canvas, draw, DURATION, renderer, onProgress) {
  const total = Math.round(DURATION * FPS);
  try {
    if (typeof VideoEncoder === 'undefined') throw new Error('no webcodecs');
    const codecs = ['avc1.640033', 'avc1.640032', 'avc1.4d0033', 'avc1.42003e'];
    let codec = null;
    for (const c of codecs) {
      const s = await VideoEncoder.isConfigSupported({ codec: c, width: W, height: H, bitrate: BITRATE, framerate: FPS }).catch(() => null);
      if (s && s.supported) { codec = c; break; }
    }
    if (!codec) throw new Error('no avc');
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: FPS }, fastStart: 'in-memory' });
    let failed = null;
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
    renderer.dispose();
    return { blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }), ext: 'mp4' };
  } catch (e) {
    // fallback: record in real time
    const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(canvas.captureStream(FPS), { mimeType, videoBitsPerSecond: BITRATE });
    const chunks = [];
    rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
    const stopped = new Promise((r) => { rec.onstop = r; });
    draw(0); rec.start();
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
    rec.stop(); await stopped;
    renderer.dispose();
    const type = (mimeType || 'video/webm').split(';')[0];
    return { blob: new Blob(chunks, { type }), ext: type === 'video/mp4' ? 'mp4' : 'webm' };
  }
}

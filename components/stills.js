// Flat, still pictures of a card: each face on its own (transparent corners), and both on black, with one light low behind them.
import { loadFonts, loadAvatar } from './drawCard';
import { makeCardRenderer } from './cardRenderer';

const W = 2400, H = 1512, FOV = 0.42;

// both sides, straight on, with transparent corners. zoom 2 = twice the pixels, for close-ups
export async function makeFaces(card, zoom = 1) {
  const [, img] = await Promise.all([loadFonts(), loadAvatar(card.avatar)]);
  const w = W * zoom, h = H * zoom, r = makeCardRenderer(card, img, w, h, 2 * zoom, FOV, true);
  const face = (ry) => {
    r.draw(ry, 0, 0.5 / Math.tan(FOV / 2)); // filling the picture exactly
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(r.canvas, 0, 0);
    return c;
  };
  const faces = { front: face(0), back: face(180) };
  r.dispose();
  return faces;
}

export async function makeStills(card) {
  const { front, back } = await makeFaces(card);

  const on = (w, h, cw, spots) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#050506'; g.fillRect(0, 0, w, h);
    // one light, centred, rising from under the bottom edge
    const l = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (let i = 0; i <= 12; i++) { const k = i / 12; l.addColorStop(k, `rgba(255,255,255,${(0.34 * (1 - k) ** 2.6).toFixed(4)})`); }
    g.save(); g.translate(w / 2, h * 1.06); g.scale(w * 0.62, h * 0.42); g.fillStyle = l; g.fillRect(-1, -1, 2, 1); g.restore();
    // the glass ribs, only seen where there is light
    const rib = h / 40;
    for (let x = (w / 2) % rib - rib; x < w; x += rib) {
      const r = g.createLinearGradient(x, 0, x + rib, 0);
      r.addColorStop(0, 'rgba(0,0,0,0.6)'); r.addColorStop(0.55, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,0,0.12)');
      g.fillStyle = r; g.fillRect(x, 0, rib, h);
    }
    const ch = cw * H / W;
    spots.forEach(([face, x, y]) => {
      g.save(); g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 90; g.shadowOffsetY = 34;
      g.drawImage(face, x - cw / 2, y - ch / 2, cw, ch); g.restore();
    });
    return c;
  };
  return {
    'card-front': front, 'card-back': back,
    'post-square': on(2160, 2160, 1500, [[front, 1080, 567], [back, 1080, 1593]]),
    'post-wide': on(3200, 1800, 1460, [[front, 830, 900], [back, 2370, 900]]),
  };
}

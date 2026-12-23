'use client';
import { useEffect, useMemo, useRef } from 'react';
import { drawFront, drawBack, loadFonts, loadAvatar, CARD_W, CARD_H } from './drawCard';
import { program, texture } from './gl';
import { CARD_FRAG as FRAG } from './cardShader';

let made = 0;

/**
 * The card, with WebGL foil. Tilts toward the pointer; flips when `flipped` changes.
 * track: 'window' | 'self' | 'none'
 */
export default function FoilCard({ card, width = 600, flipped = false, track = 'window', onReady, onClick }) {
  const wrap = useRef(null);
  const cv = useRef(null);
  const st = useRef({ x: 0, y: 0, tx: 0, ty: 0, f: 0, tf: 0, active: false });
  st.current.tf = flipped ? 1 : 0;

  useEffect(() => {
    let raf, gl, prog, alive = true;
    const canvas = cv.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    (async () => {
      const [, img] = await Promise.all([loadFonts(), loadAvatar(card.avatar)]);
      if (!alive) return;
      const sc = width > 700 ? 2.4 : 2;
      const front = drawFront(card, img, sc);
      const back = drawBack(card, img, sc);
      gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
      if (!gl) return;
      prog = program(gl, FRAG);
      texture(gl, 0, front.ink); texture(gl, 1, front.foil);
      texture(gl, 2, back.ink); texture(gl, 3, back.foil);
      gl.uniform1i(prog.u.uInk, 0); gl.uniform1i(prog.u.uFoil, 1);
      gl.uniform1i(prog.u.uInkB, 2); gl.uniform1i(prog.u.uFoilB, 3);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(width * CARD_H / CARD_W * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);

      const frame = (now) => {
        if (!alive) return;
        const s = st.current;
        if (!s.active && !reduce) {
          const t = now / 1000;
          s.tx = Math.sin(t * 0.5) * 0.35;
          s.ty = Math.cos(t * 0.37) * 0.2;
        }
        s.x += (s.tx - s.x) * 0.09;
        s.y += (s.ty - s.y) * 0.09;
        s.f += (s.tf - s.f) * (reduce ? 1 : 0.1);
        const angle = s.f * 180;
        const back = angle > 90;
        if (wrap.current) {
          wrap.current.style.transform = `rotateX(${(-s.y * 12).toFixed(2)}deg) rotateY(${(angle + s.x * 18).toFixed(2)}deg)`;
        }
        gl.uniform1f(prog.u.uBack, back ? 1 : 0);
        gl.uniform2f(prog.u.uTilt, back ? -s.x : s.x, s.y);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
      onReady && onReady(canvas);
    })();

    const target = track === 'window' ? window : track === 'self' ? wrap.current?.parentElement : null;
    const move = (e) => {
      const s = st.current;
      if (track === 'window') {
        s.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        s.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      } else {
        const r = target.getBoundingClientRect();
        s.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        s.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
      }
      s.active = true;
    };
    const leaveEl = track === 'window' ? document.documentElement : target;
    const leave = () => { st.current.active = false; };
    if (target) { target.addEventListener('pointermove', move); leaveEl.addEventListener('pointerleave', leave); }
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      if (target) { target.removeEventListener('pointermove', move); leaveEl.removeEventListener('pointerleave', leave); }
      const lose = gl && gl.getExtension('WEBGL_lose_context');
      lose && lose.loseContext();
    };
  }, [card, width, track]);

  // a canvas whose WebGL was closed can't be drawn on again: every new drawing gets its own
  const id = useMemo(() => ++made, [card, width, track]);
  const h = Math.round(width * CARD_H / CARD_W);
  const r = width * 0.04;
  return (
    <div style={{ perspective: 1600, width, height: h }} onClick={onClick}>
      <div ref={wrap} className="card3d" style={{ width, height: h, borderRadius: r }}>
        <canvas key={id} ref={cv} style={{ width, height: h, borderRadius: r, display: 'block' }} />
      </div>
    </div>
  );
}

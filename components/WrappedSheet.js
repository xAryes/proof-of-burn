'use client';
import { useEffect, useRef, useState } from 'react';
import { KINDS, hasAi, makeWrapped } from './wrapped';
import { encode } from './encode';

const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

// pick a kind, watch it play, save it
export default function WrappedSheet({ card, intent, onAddAi, onClose }) {
  const [kind, setKind] = useState('code');
  const [busy, setBusy] = useState(null); // null, or how far the video is, 0 to 1
  const [file, setFile] = useState(null);
  const [error, setError] = useState(false);
  const [mobile, setMobile] = useState(false);
  const box = useRef(null), film = useRef(null), working = useRef(false);
  const ai = hasAi(card), name = `${card.login}-${card.year}-${kind}`;

  useEffect(() => setMobile(/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)), []);
  useEffect(() => { const esc = (e) => e.key === 'Escape' && !working.current && onClose(); addEventListener('keydown', esc); return () => removeEventListener('keydown', esc); }, [onClose]);
  useEffect(() => {
    let off = false, raf = 0, w = null; setFile(null); setError(false);
    makeWrapped(card, kind).then((made) => {
      if (off) { made.dispose(); return; }
      w = film.current = made; box.current.replaceChildren(w.canvas);
      const t0 = performance.now(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const tick = () => { if (!working.current) w.draw(still ? w.stills[0] : ((performance.now() - t0) / 1000) % w.duration); raf = requestAnimationFrame(tick); };
      tick();
    }).catch((e) => { console.error(e); setError(true); });
    return () => { off = true; cancelAnimationFrame(raf); film.current = null; if (w) w.dispose(); };
  }, [card, kind]);

  const video = async () => {
    if (!film.current) return;
    working.current = true; setBusy(0); setError(false);
    try {
      const { blob, ext } = await encode(film.current, setBusy), f = new File([blob], `${name}.${ext}`, { type: blob.type });
      if (mobile && navigator.canShare?.({ files: [f] })) setFile(f); else save(f, f.name);
    } catch (e) { console.error(e); setError(true); }
    working.current = false; setBusy(null);
  };
  const pictures = async () => {
    const w = film.current; if (!w) return; working.current = true;
    for (const [i, t] of w.stills.entries()) { w.draw(t); save(await new Promise((r) => w.canvas.toBlob(r, 'image/png')), `${name}-${i + 1}.png`); await new Promise((r) => setTimeout(r, 250)); }
    working.current = false;
  };

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && busy == null && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Your Wrapped">
        <button className="close" disabled={busy != null} onClick={onClose} aria-label="Close">×</button>
        <div className="preview" ref={box} />
        <div className="sheetside">
          <h3>Your Wrapped</h3>
          <div className="kinds">
            {KINDS.map((k) => (
              <button key={k.id} aria-pressed={kind === k.id} disabled={busy != null} onClick={() => (k.ai && !ai ? onAddAi() : setKind(k.id))}>
                <i style={{ background: k.color }} />{k.label}{k.ai && !ai && <span>Add your AI year</span>}
              </button>
            ))}
          </div>
          {file
            ? <button className="btn dark wide" onClick={() => navigator.share({ files: [file] }).catch(() => {})}>Share video</button>
            : <button className="btn dark wide" disabled={busy != null} onClick={video}>{busy == null ? 'Save video' : `Making it… ${Math.round(busy * 100)}%`}</button>}
          <button className="btn wide" disabled={busy != null} onClick={pictures}>Save as pictures</button>
          <a className="btn wide" href={intent} target="_blank" rel="noopener">Open X</a>
          {error && <p role="alert">That did not work. Try again, or use Chrome.</p>}
        </div>
      </div>
    </div>
  );
}

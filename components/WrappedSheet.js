'use client';
import { useEffect, useRef, useState } from 'react';
import { KINDS, hasAi, makeWrapped } from './wrapped';
import { encode } from './encode';
import { cutSong, readSong } from './music';

const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

// pick a kind, watch it play, save it
export default function WrappedSheet({ card, intent, onAddAi, onClose }) {
  const [kind, setKind] = useState('code');
  const [busy, setBusy] = useState(null); // null, or how far the video is, 0 to 1
  const [file, setFile] = useState(null);
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(0); // goes up each time a new film is on screen
  const [mobile, setMobile] = useState(false);
  const [song, setSong] = useState(null); // your own file: see music.js
  const [reading, setReading] = useState(false);
  const [songError, setSongError] = useState(false);
  const box = useRef(null), pick = useRef(null), sound = useRef(null), begin = useRef(0), film = useRef(null), working = useRef(false);
  const ai = hasAi(card), name = `${card.login}-${card.year}-${kind}`;

  useEffect(() => setMobile(/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)), []);
  useEffect(() => { const esc = (e) => e.key === 'Escape' && !working.current && onClose(); addEventListener('keydown', esc); return () => removeEventListener('keydown', esc); }, [onClose]);
  useEffect(() => {
    let off = false, raf = 0, w = null; setFile(null); setError(false);
    makeWrapped(card, kind, song?.beat).then((made) => {
      if (off) { made.dispose(); return; }
      w = film.current = made; box.current.replaceChildren(w.canvas);
      begin.current = performance.now(); const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const tick = () => { if (!working.current) w.draw(still ? w.stills[0] : ((performance.now() - begin.current) / 1000) % w.duration); raf = requestAnimationFrame(tick); };
      tick(); setReady((n) => n + 1);
    }).catch((e) => { console.error(e); setError(true); });
    return () => { off = true; cancelAnimationFrame(raf); film.current = null; if (w) w.dispose(); };
  }, [card, kind, song?.beat]);
  // the song plays with the film, and both start again together
  useEffect(() => {
    const w = film.current; if (!song || !w || busy != null) return;
    const ctx = sound.current, src = ctx.createBufferSource(); src.buffer = cutSong(song, song.start, w.duration); src.loop = true; src.connect(ctx.destination); src.start(); begin.current = performance.now() + (ctx.outputLatency || 0) * 1000;
    return () => { src.stop(); src.disconnect(); };
  }, [song, ready, busy]);
  useEffect(() => () => { sound.current?.close(); }, []);

  const addSong = async (f) => {
    if (!f) return; sound.current ||= new AudioContext(); sound.current.resume(); setReading(true); setSongError(false); setFile(null);
    try { setSong(await readSong(await f.arrayBuffer(), f.name.replace(/\.[^.]+$/, ''))); } catch (e) { console.error(e); setSongError(true); }
    setReading(false);
  };
  const move = (bars) => { setFile(null); setSong((s) => ({ ...s, start: Math.min(Math.max(s.start % s.beat, s.start + bars * 4 * s.beat), Math.max(0, s.buffer.duration - 5)) })); };
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  const video = async () => {
    if (!film.current) return;
    working.current = true; setBusy(0); setError(false);
    try {
      const { blob, ext } = await encode(film.current, setBusy, song && cutSong(song, song.start, film.current.duration)), f = new File([blob], `${name}.${ext}`, { type: blob.type });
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
          <input ref={pick} type="file" accept="audio/*" hidden onChange={(e) => { addSong(e.target.files[0]); e.target.value = ''; }} />
          {song
            ? <div className="song">
                <b title={song.name}>{song.name}</b>
                <div><button disabled={busy != null} onClick={() => move(-1)} aria-label="Start the song earlier">−</button><span>from {clock(song.start)}</span><button disabled={busy != null} onClick={() => move(1)} aria-label="Start the song later">+</button><button className="off" disabled={busy != null} onClick={() => setSong(null)}>Remove</button></div>
              </div>
            : <button className="btn wide" disabled={busy != null || reading} onClick={() => pick.current.click()}>{reading ? 'Finding the beat…' : 'Add music'}</button>}
          {songError && <p role="alert">This file could not be read. Try an MP3, M4A or WAV of at least 5 seconds.</p>}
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

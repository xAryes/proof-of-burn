'use client';
import { useEffect, useMemo, useState } from 'react';
import Fit from './Fit';
import { NAME } from './name';
import WrappedSheet from './WrappedSheet';
import { KINDS, hasAi, makeWrapped } from './wrapped';
import { cutSong, readSong } from './music';
import { encode } from './encode';
import { makeStills } from './stills';
import ConnectSheet, { ClaudeMark, CodexMark } from './ConnectSheet';

const FlipIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M3 21v-5h5"/></svg>
);

export default function CardView({ card: base, share = true, max = 900 }) {
  const [ai, setAi] = useState(base.ai || null);
  const card = useMemo(() => ({ ...base, ai }), [base, ai]);
  const [sheet, setSheet] = useState(false);
  const onAi = (next) => { setAi(next); };

  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);

  const url = typeof window !== 'undefined' ? `${location.origin}/${card.login}${card.ai ? `?ai=${card.ai.raw}` : ''}` : '';
  // run from your own computer, the card has no address anyone else can open: leave it out of the post
  const local = typeof window !== 'undefined' && /^(localhost|127\.|0\.|\[::1\]|192\.168\.|10\.)/.test(location.host);
  const text = `My ${card.year}, wrapped.\n\nMade with ${NAME}: github.com/xAryes/proof-of-burn`;

  // on a local copy, scripts/ can ask for the pictures and the films
  useEffect(() => { if (location.hostname === 'localhost') window.commitId = {
    stills: () => makeStills(card),
    card, kinds: () => KINDS.filter((k) => !k.ai || hasAi(card)).map((k) => k.id),
    wrapped: async (kind, video, o, music) => {
      const days = card.days.map((n, i) => (i > (o?.last ?? 999) ? 0 : o?.best && n === card.best ? o.best : n));
      const song = music && await readSong(Uint8Array.from(atob(music.data), (ch) => ch.charCodeAt(0)).buffer); if (song && music.start != null) song.start = music.start;
      const w = await makeWrapped({ ...card, ...o, days, active: days.filter(Boolean).length }, kind, song?.beat), stills = w.stills.map((t) => { w.draw(t); return w.canvas.toDataURL('image/png'); });
      let v = null; if (video) { const { blob, ext } = await encode(w, null, song && cutSong(song, song.start, w.duration)); v = { ext, data: await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }) }; }
      w.dispose(); return { stills, video: v, song: song && { bpm: 60 / song.beat, start: song.start } };
    },
  }; }, [card]);

  const saveImage = async () => {
    setSaving(true);
    try {
      const c = (await makeStills(card))['post-square'];
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${card.login}-${card.year}-on-github.png`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { console.error(e); }
    setSaving(false);
  };
  const intent = `https://x.com/intent/post?text=${encodeURIComponent(text)}${local ? '' : `&url=${encodeURIComponent(url)}`}`;

  return (
    <>
      <div className="cardarea">
        <Fit card={card} max={max} flipped={flipped} track="window" onClick={() => setFlipped((f) => !f)} />
      </div>
      {share && <div className="row">
        <button className="btn" onClick={() => setFlipped((f) => !f)}><FlipIcon />Flip</button>
        {share && <>
          <button className="btn dark" onClick={() => setOpen(true)}>Make your Wrapped</button>
          <button className="btn" disabled={saving} onClick={saveImage}>{saving ? 'Saving…' : 'Save image'}</button>
          <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}>{copied ? 'Copied' : 'Copy link'}</button>
        </>}
      </div>}
      {share && (
        <button className={`aichip ${ai ? 'on' : ''}`} onClick={() => setSheet(true)}>
          <ClaudeMark size={16} /><CodexMark size={16} />
          {ai ? <>{[ai.c.s && `Claude Code ${ai.c.h} h`, ai.x.s && `Codex ${ai.x.h} h`].filter(Boolean).join(' · ')}<span>Edit</span></> : <>Add your Claude Code and Codex year</>}
        </button>
      )}
      {sheet && <ConnectSheet year={base.year} login={base.login} ai={ai} onAi={onAi} onClose={() => setSheet(false)} />}

      {open && <WrappedSheet card={card} intent={intent} onClose={() => setOpen(false)} onAddAi={() => { setOpen(false); setSheet(true); }} />}
    </>
  );
}

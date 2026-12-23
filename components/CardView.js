'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Fit from './Fit';
import { NAME } from './name';
import { makeStory } from './storyVideo';
import { makeStills } from './stills';
import { makePosters } from './posters';
import { makeSeries } from './series';
import { makeMore } from './more';
import { makeFilms } from './films';
import { makePeople } from './people';
import { FONTS, ghMark, drawFront, drawBack, loadFonts, loadAvatar, text as text2d } from './drawCard';
import ConnectSheet, { ClaudeMark, CodexMark } from './ConnectSheet';

const XLogo = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.9-6.4L6.3 22H3.2l7.3-8.3L1 2h6.3l4.4 5.9L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z"/></svg>
);
const FlipIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M3 21v-5h5"/></svg>
);

export default function CardView({ card: base, share = true, max = 900 }) {
  const [ai, setAi] = useState(base.ai || null);
  const card = useMemo(() => ({ ...base, ai }), [base, ai]);
  const [sheet, setSheet] = useState(false);
  const onAi = (next) => { setAi(next); job.current = null; setVideo(null); };

  const [flipped, setFlipped] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [video, setVideo] = useState(null); // { url, file }
  const job = useRef(null);
  const [mobile, setMobile] = useState(false);
  useEffect(() => setMobile(/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)), []);

  const url = typeof window !== 'undefined' ? `${location.origin}/${card.login}${card.ai ? `?ai=${card.ai.raw}` : ''}` : '';
  // run from your own computer, the card has no address anyone else can open: leave it out of the post
  const local = typeof window !== 'undefined' && /^(localhost|127\.|0\.|\[::1\]|192\.168\.|10\.)/.test(location.host);
  const claudeShare = card.coauth && card.coauth.all ? Math.round((100 * card.coauth.claude) / card.coauth.all) : 0;
  const text = `My ${card.year} on GitHub: ${card.total.toLocaleString('en-US')} contributions, a ${card.streak}-day streak${claudeShare ? `, ${claudeShare}% of commits written with Claude` : ''}${card.ai && card.ai.c.h ? `, ${card.ai.c.h} hours in Claude Code` : ''}.\n\nMade with ${NAME} by @chainhera (github.com/xAryes/proof-of-burn).${local ? '' : ' Get yours:'}`;

  const make = () => {
    if (!job.current) {
      job.current = makeStory(card, { host: location.host, onProgress: setProgress }).then(({ blob, ext }) => {
        const file = new File([blob], `${card.login}-${card.year}-on-github.${ext}`, { type: blob.type });
        const v = { url: URL.createObjectURL(blob), file };
        setVideo(v);
        return v;
      }).catch((e) => { console.error(e); job.current = null; return null; });
    }
    return job.current;
  };
  // start the video quietly once the page is idle, so "Post on X" is instant
  useEffect(() => {
    if (!share || navigator.webdriver) return; // scripts ask for the film they want
    const id = setTimeout(make, 1200);
    return () => clearTimeout(id);
  }, [share, ai]); // eslint-disable-line react-hooks/exhaustive-deps

  // on a local copy, scripts/ can ask for any backdrop or a single frame
  useEffect(() => { if (location.hostname === 'localhost') window.commitId = {
    // the four flat canvases, for the 3D scene in render/
    faces: async (scale = 3, who = 0, o) => { // who: 0 is this card, 1 to 13 the made-up people
      const own = { ...base, ai, ...o }, card = who ? makePeople(own)[who - 1] : own, [, img] = await Promise.all([loadFonts(), loadAvatar(card.avatar)]);
      const f = drawFront(card, img, scale), b = drawBack(card, img, scale);
      // how the film ends: GitHub's mark, the name, whose card it is
      const title = document.createElement('canvas'); title.width = 2400; title.height = 1200;
      const g = title.getContext('2d');
      g.fillStyle = '#fff'; ghMark(g, 1200 - 150, 90, 300);
      text2d(g, NAME, 1200, 760, { size: 330, weight: 600, color: '#fff', align: 'center', track: -12 });
      text2d(g, card.line || `github.com/${card.login}`, 1200, 930, { size: 92, weight: 500, color: 'rgba(255,255,255,0.62)', align: 'center', track: -1 });
      return { title, 'front-ink': f.ink, 'front-foil': f.foil, 'back-ink': b.ink, 'back-foil': b.foil };
    },
    // one word in white, for the 3D scene. It starts 40 px from the left, its feet at 200 px; 240 px is one unit of type
    word: async (t) => {
      await loadFonts(); const o = { size: 240, weight: 600, color: '#fff', track: -9 }, m = document.createElement('canvas').getContext('2d');
      m.font = `600 240px ${FONTS.sans}`; const c = document.createElement('canvas'); c.width = Math.ceil(m.measureText(t).width) + 100; c.height = 270;
      text2d(c.getContext('2d'), t, 40, 200, o); return c;
    },
    stills: () => makeStills(card), posters: (o) => makePosters({ ...card, ...o }), series: (o) => makeSeries({ ...card, ...o }), more: (o) => makeMore({ ...card, ...o }), film: (name, o) => makeFilms({ ...card, ...o }, name),
    card, story: (o) => makeStory(card, { host: location.host, ...o }),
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
  const post = () => { setOpen(true); make(); };
  const intent = `https://x.com/intent/post?text=${encodeURIComponent(text)}${local ? '' : `&url=${encodeURIComponent(url)}`}`;
  const saveAndOpenX = () => {
    if (!video) return;
    const a = document.createElement('a'); a.href = video.url; a.download = video.file.name; a.click();
    window.open(intent, '_blank', 'noopener');
  };
  const shareSheet = async () => {
    if (!video) return;
    try { await navigator.share({ files: [video.file], text: local ? text : `${text} ${url}` }); } catch {}
  };
  const canShareFile = video && typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [video.file] });

  return (
    <>
      <div className="cardarea">
        <Fit card={card} max={max} flipped={flipped} track="window" onClick={() => setFlipped((f) => !f)} />
      </div>
      {share && <div className="row">
        <button className="btn" onClick={() => setFlipped((f) => !f)}><FlipIcon />Flip</button>
        {share && <>
          <button className="btn dark" onClick={post}><XLogo />Post on X</button>
          <button className="btn" disabled={saving} onClick={saveImage}>{saving ? 'Saving…' : 'Save image'}</button>
          <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}>{copied ? 'Copied' : 'Copy link'}</button>
        </>}
      </div>}
      {share && (
        <button className={`aichip ${ai ? 'on' : ''}`} onClick={() => setSheet(true)}>
          <ClaudeMark size={16} /><CodexMark size={16} />
          {ai ? <>Claude Code {ai.c.h} h · Codex {ai.x.h} h<span>Edit</span></> : <>Add your Claude Code and Codex year</>}
        </button>
      )}
      {sheet && <ConnectSheet year={base.year} login={base.login} ai={ai} onAi={onAi} onClose={() => setSheet(false)} />}

      {open && (
        <div className="modal" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="sheet">
            <button className="close" onClick={() => setOpen(false)} aria-label="Close">×</button>
            <div className="preview">
              {video ? <video src={video.url} autoPlay loop muted playsInline /> : (
                <div className="making"><div className="bar"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div><span>Making your video… {Math.round(progress * 100)}%</span></div>
              )}
            </div>
            <div className="sheetside">
              <h3>Your year, as a video</h3>
              <p>{mobile ? 'Share it straight to X with the button below.' : 'Save the video, then attach it to your post on X. The post text is filled in for you.'}</p>
              {mobile && canShareFile
                ? <button className="btn dark wide" disabled={!video} onClick={shareSheet}><XLogo />Share video</button>
                : <button className="btn dark wide" disabled={!video} onClick={saveAndOpenX}><XLogo />Save video and open X</button>}
              {!local && <a className="btn wide" href={intent} target="_blank" rel="noopener">Post the link only</a>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

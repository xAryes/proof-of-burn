'use client';
import { useEffect, useState } from 'react';
import { connectTool, mergeAi, canPickFolder } from './readAi';
import { big, prettyModel } from './drawCard';

// Brand-style marks (drawn here, not official artwork)
export const ClaudeMark = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    {Array.from({ length: 12 }, (_, i) => (
      <rect key={i} x="11" y="1.5" width="2" height="9" rx="1" fill="#d97757" transform={`rotate(${i * 30} 12 12)`} />
    ))}
  </svg>
);
export const CodexMark = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <rect x="1" y="1" width="22" height="22" rx="6" fill="#111" />
    <path d="M6.5 8.5 10 12l-3.5 3.5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M12 16h5.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const TOOLS = [
  { key: 'claude', name: 'Claude Code', by: 'Anthropic', folder: '.claude', Mark: ClaudeMark },
  { key: 'codex', name: 'Codex', by: 'OpenAI', folder: '.codex', Mark: CodexMark },
];

const pathOf = (key, os) => (os === 'win' ? `%USERPROFILE%\\.${key}` : `~/.${key}`);
const Keys = ({ k }) => k.split(' ').map((c) => <kbd key={c}>{c}</kbd>);

export default function ConnectSheet({ year, login, ai, onAi, onClose }) {
  const [state, setState] = useState({}); // key -> { p } | { err }
  const [desktop, setDesktop] = useState(true), [os, setOs] = useState('mac');
  useEffect(() => {
    const ua = navigator.userAgent;
    setDesktop(canPickFolder() && !/Mobi|Android|iPhone|iPad/i.test(ua)); setOs(/Mac/i.test(ua) ? 'mac' : /Win/i.test(ua) ? 'win' : 'linux');
  }, []);

  const go = async (key) => {
    setState((s) => ({ ...s, [key]: { open: true } })); // the steps stay on screen while the folder window is open
    // folders that start with a dot are hidden in Finder, so the path is ready to paste
    navigator.clipboard?.writeText(pathOf(key, os)).catch(() => {});
    try {
      const got = await connectTool(key, year, (p) => setState((s) => ({ ...s, [key]: { p } })));
      const next = mergeAi(ai, got, year);
      onAi(next);
      history.replaceState(null, '', `/${login}?ai=${next.raw}`);
      setState((s) => ({ ...s, [key]: undefined }));
    } catch (e) {
      if (e?.name === 'AbortError') { setState((s) => ({ ...s, [key]: undefined })); return; }
      setState((s) => ({ ...s, [key]: { err: e?.message || 'Could not read that folder.' } }));
    }
  };

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="connectsheet">
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <h3>Add your year with AI</h3>
        <p className="lead">Your hours, tokens and favourite model, next to your commits.</p>
        <div className="tools">
          {TOOLS.map(({ key, name, by, folder, Mark }) => {
            const st = state[key];
            const data = key === 'claude' ? ai?.c : ai?.x;
            const connected = data && (data.h || data.t);
            return (
              <div key={key} className={`tool ${connected ? 'done' : ''}`}>
                <div className="toolhead">
                  <Mark size={30} />
                  <div><b>{name}</b><span>{by}</span></div>
                  {connected && <em>Connected</em>}
                </div>
                {connected ? (
                  <div className="toolstats">
                    <div><b>{data.h.toLocaleString('en-US').replace(/,/g, '\u2004')} h</b><span>hours</span></div>
                    <div><b>{big(data.t)}</b><span>tokens</span></div>
                    <div><b>{prettyModel(data.mod) || '-'}</b><span>model</span></div>
                  </div>
                ) : st && st.p !== undefined ? (
                  <div className="toolprog"><div className="track"><i style={{ width: `${Math.round(st.p * 100)}%` }} /></div><span>Reading your {name} history… {Math.round(st.p * 100)}%</span></div>
                ) : (
                  <ol className="steps2">
                    <li>Click Connect. It copies <code>{pathOf(key, os)}</code> for you</li>
                    {os === 'mac' ? <>
                      <li>In the window that opens, press <Keys k="⌘ ⇧ G" />, then paste with <Keys k="⌘ V" /></li>
                      <li>Press <Keys k="Return" />, then confirm</li>
                    </> : os === 'win' ? <>
                      <li>In the window that opens, paste it in the address bar and press <Keys k="Enter" /></li>
                      <li>Click Select Folder</li>
                    </> : <>
                      <li>In the window that opens, press <Keys k="Ctrl L" /> and paste it</li>
                      <li>Confirm. To see hidden folders, press <Keys k="Ctrl H" /></li>
                    </>}
                  </ol>
                )}
                {st?.err && <div className="toolerr">{st.err}</div>}
                <button className={`btn ${connected ? '' : 'dark'} wide`} disabled={!desktop || (st && (st.open || st.p !== undefined))} onClick={() => go(key)}>
                  {!desktop ? 'Open on your computer' : st?.open ? `Choose the ${folder} folder…` : connected ? 'Read again' : `Connect ${name}`}
                </button>
              </div>
            );
          })}
        </div>
        <p className="fine term">Rather use the terminal? In this project’s folder: <code>npm run ai -- {login}</code></p>
        <p className="fine">Read on your computer, in this tab. Nothing is uploaded; only the totals are added to your card link.</p>
      </div>
    </div>
  );
}

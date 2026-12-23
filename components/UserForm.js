'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function UserForm({ autoFocus, compact }) {
  const router = useRouter();
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const login = v.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?github\.com\//i, '').split(/[/?#]/)[0];
    if (!/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(login)) { setErr('That is not a GitHub username.'); return; }
    setErr(''); setBusy(true);
    router.push('/' + login);
  };
  return (
    <div className={compact ? 'formwrap compact' : 'formwrap'}>
      <form className="form" onSubmit={submit}>
        <span>github.com/</span>
        <input value={v} onChange={(e) => { setV(e.target.value); setBusy(false); }} placeholder="username" autoFocus={autoFocus}
          autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="GitHub username" />
        <button disabled={busy}>{busy ? 'Loading…' : compact ? 'Get yours' : 'Get my card'}</button>
      </form>
      {err && <div className="err">{err}</div>}
    </div>
  );
}

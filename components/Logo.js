import { NAME } from './name';

// The mark: a little holographic card with a commit dot.
export default function Logo() {
  return (
    <span className="logo">
      <svg width="26" height="18" viewBox="0 0 26 18" aria-hidden>
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9ff3e0" /><stop offset="0.4" stopColor="#b8a6ff" /><stop offset="0.75" stopColor="#f4a3c0" /><stop offset="1" stopColor="#ffd9a8" />
          </linearGradient>
        </defs>
        <rect x="0.5" y="0.5" width="25" height="17" rx="4" fill="url(#lg)" />
        <rect x="0.5" y="0.5" width="25" height="17" rx="4" fill="none" stroke="rgba(0,0,0,0.12)" />
        <circle cx="8" cy="9" r="3.2" fill="none" stroke="#24448f" strokeWidth="1.6" />
        <path d="M1 9h3.8M11.2 9H25" stroke="#24448f" strokeWidth="1.6" />
      </svg>
      {NAME}
    </span>
  );
}

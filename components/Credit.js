import { GH_PATH } from './drawCard';

// Credit: the author's GitHub.
export default function Credit() {
  return (
    <a className="credit" href="https://github.com/xAryes" target="_blank" rel="noopener">
      <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden><path d={GH_PATH} /></svg>
      Made by xAryes
    </a>
  );
}

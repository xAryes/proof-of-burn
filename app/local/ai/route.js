// The one-click "Add my AI year": runs bin/ai-year.mjs on this computer and streams its progress, then the totals.
// Only for the page open on this same computer. Anything else is refused: another site, another machine, a hosted copy.
import { spawn } from 'node:child_process';
import { decodeAi } from '@/lib/ai';

export const dynamic = 'force-dynamic';
const HERE = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export async function POST(req) {
  const host = req.headers.get('host') || '', year = Number(new URL(req.url).searchParams.get('year'));
  if (process.env.VERCEL || !HERE.test(host) || req.headers.get('origin') !== `http://${host}`) return new Response('Only on your own computer', { status: 403 });
  if (!Number.isInteger(year) || year < 2008 || year > 2100) return new Response('Bad year', { status: 400 });

  const child = spawn(process.execPath, ['bin/ai-year.mjs', 'me', '--year', String(year), '--json'], { stdio: ['ignore', 'pipe', 'ignore'] });
  const stop = () => child.kill(); req.signal.addEventListener('abort', stop);
  const say = (o) => new TextEncoder().encode(JSON.stringify(o) + '\n');
  return new Response(new ReadableStream({
    async start(out) {
      const closed = new Promise((r) => { child.on('error', r); child.on('close', r); });
      let buf = '', ai = null;
      try {
        child.stdout.setEncoding('utf8');
        for await (const part of child.stdout) {
          buf += part; const lines = buf.split('\n'); buf = lines.pop();
          for (const l of lines) { const m = JSON.parse(l); if (m.ai) ai = decodeAi(m.ai, year); else out.enqueue(say(m)); }
        }
        await closed;
        out.enqueue(say(ai ? { ai } : { err: 'Could not read your logs.' })); out.close();
      } catch { stop(); try { out.close(); } catch {} }
    },
    cancel: stop,
  }), { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' } });
}

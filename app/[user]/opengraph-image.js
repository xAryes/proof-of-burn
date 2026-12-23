import { NAME } from '@/components/name';
import { ImageResponse } from 'next/og';
import { getCard, validLogin } from '@/lib/github';
import { GH_PATH } from '@/components/drawCard';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'A GitHub year on one card';

async function font(family, weight) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}:wght@${weight}`, {
    headers: { 'User-Agent': 'Mozilla/4.0' }, // old UA -> truetype, which the renderer reads
  })).text();
  const url = css.match(/src: url\((.+?)\)/)?.[1];
  return url ? (await fetch(url)).arrayBuffer() : null;
}

const INK = '#15171c';
const MUTE = 'rgba(21,23,28,0.5)';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PAGE = 'radial-gradient(circle at 12% 10%, rgba(159,243,224,0.45), transparent 45%), radial-gradient(circle at 92% 18%, rgba(184,166,255,0.4), transparent 45%), radial-gradient(circle at 60% 100%, rgba(244,163,192,0.35), transparent 50%), #efefed';
const HOLO = 'linear-gradient(100deg, #3b4fa8, #7a4fc0 35%, #b0457e 65%, #2f7f75)';

export default async function Image({ params }) {
  const { user } = await params;
  const c = validLogin(user) ? await getCard(user).catch(() => null) : null;
  const [b, m] = await Promise.all([font('Instrument Sans', 600), font('Instrument Sans', 500)]);
  const fonts = [b && { name: 'S', data: b, weight: 600 }, m && { name: 'S', data: m, weight: 500 }].filter(Boolean);

  if (!c) {
    return new ImageResponse(<div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: PAGE, fontFamily: 'S', fontSize: 80, fontWeight: 600 }}>{NAME}</div>, { ...size, fonts });
  }

  const CW = 940, CH = Math.round(CW * 756 / 1200), k = CW / 1200;
  const px = (v) => Math.round(v * k);
  const P = 64, gy = 470, pitch = (1200 - 2 * P) / 53;
  const active = c.days.filter((n) => n > 0).sort((a, z) => a - z);
  const q = (f) => active.length ? active[Math.min(active.length - 1, Math.floor(f * active.length))] : 1;
  const [q1, q2, q3, q9] = [q(0.25), q(0.5), q(0.75), q(0.92)];
  const holoAt = (x) => ['#3b4fa8', '#5a4fc0', '#7a4fc0', '#a04a9a', '#b0457e', '#2f7f75'][Math.min(5, Math.floor(x * 6))];
  const cells = c.days.map((n, i) => {
    const kk = i + c.firstWeekday, col = Math.floor(kk / 7);
    const a = !n ? 0.06 : n <= q1 ? 0.22 : n <= q2 ? 0.42 : n <= q3 ? 0.66 : 0.9;
    return <div key={i} style={{ position: 'absolute', left: px(P + col * pitch), top: px(gy + (kk % 7) * pitch), width: px(pitch - 4), height: px(pitch - 4), borderRadius: 3,
      background: n >= q9 ? holoAt(col / 53) : INK, opacity: n >= q9 ? 1 : a }} />;
  });

  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: PAGE, fontFamily: 'S', color: INK }}>
      <div style={{ position: 'relative', width: CW, height: CH, borderRadius: px(50), display: 'flex', background: 'linear-gradient(135deg, #fbfbfa, #f1f1ef)',
        boxShadow: '0 30px 60px -24px rgba(20,30,60,0.4)' }}>
        <img src={`${c.avatar}${c.avatar.includes('?') ? '&' : '?'}s=160`} width={px(80)} height={px(80)} style={{ position: 'absolute', left: px(P), top: px(64), borderRadius: 999 }} />
        <div style={{ position: 'absolute', left: px(P + 104), top: px(70), display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: px(32), fontWeight: 600 }}>{c.name.slice(0, 30)}</div>
          <div style={{ fontSize: px(21), fontWeight: 500, color: MUTE }}>{`@${c.login}`}</div>
        </div>
        <svg width={px(44)} height={px(44)} viewBox="0 0 16 16" style={{ position: 'absolute', right: px(P), top: px(66) }}><path d={GH_PATH} fill={INK} /></svg>
        <div style={{ position: 'absolute', left: px(P - 6), top: px(200), fontSize: px(168), fontWeight: 600, letterSpacing: -px(6), lineHeight: 1,
          backgroundImage: HOLO, backgroundClip: 'text', color: 'transparent' }}>{c.total.toLocaleString('en-US').replace(/,/g, '\u2004')}</div>
        <div style={{ position: 'absolute', left: px(P), top: px(374), fontSize: px(26), fontWeight: 500, color: MUTE }}>{`contributions in ${c.year}`}</div>
        <div style={{ position: 'absolute', right: px(P), top: px(206), display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: px(20) }}>
          {[[String(c.best), `best day · ${c.bestLabel}`], [`${c.streak} days`, 'longest streak'], (c.coauth && c.coauth.all && c.coauth.claude ? [`${Math.round(100 * c.coauth.claude / c.coauth.all)}%`, 'commits with Claude'] : [c.topDay, 'favourite day'])].map(([v, l]) => (
            <div key={l} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <div style={{ fontSize: px(30), fontWeight: 600 }}>{v}</div>
              <div style={{ fontSize: px(17), fontWeight: 500, color: MUTE }}>{l}</div>
            </div>
          ))}
        </div>
        <div style={{ position: 'absolute', left: 0, top: 0, width: CW, height: CH, display: 'flex' }}>{cells}</div>
        <div style={{ position: 'absolute', left: px(P), bottom: px(36), fontSize: px(19), fontWeight: 500, color: MUTE }}>{`github.com/${c.login}`}</div>
        <div style={{ position: 'absolute', right: px(P), bottom: px(36), fontSize: px(19), fontWeight: 500, color: MUTE }}>{`${c.active} active days · ${NAME} by github.com/xAryes`}</div>
      </div>
    </div>,
    { ...size, fonts }
  );
}

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { NAME } from '@/components/name';
import Logo from '@/components/Logo';
import CardView from '@/components/CardView';
import UserForm from '@/components/UserForm';
import Credit from '@/components/Credit';
import { getCard, validLogin } from '@/lib/github';
import { decodeAi } from '@/lib/ai';

export const revalidate = 3600;

export async function generateMetadata({ params }) {
  const { user } = await params;
  if (!validLogin(user)) return {};
  const c = await getCard(user).catch(() => null);
  if (!c) return { title: NAME };
  const title = `${c.name}'s ${c.year} on GitHub · ${c.total.toLocaleString('en-US').replace(/,/g, '\u2004')} contributions`;
  const description = `Best day ${c.best}, a ${c.streak}-day streak. Get your card.`;
  return { title, description, openGraph: { title, description }, twitter: { card: 'summary_large_image', title, description } };
}

export default async function UserPage({ params, searchParams }) {
  const { user } = await params;
  const { ai } = await searchParams;
  if (!validLogin(user)) notFound();
  const base = await getCard(user).catch((e) => { console.error(user, e.message); return 'slow'; });
  if (!base) notFound();
  if (base === 'slow') return (
    <>
      <header className="bar"><Link href="/"><Logo /></Link></header>
      <main className="main" style={{ paddingTop: 100 }}>
        <h1>GitHub is slow right now</h1>
        <p className="sub">We could not read @{user}'s year. Reload the page in a moment.</p>
      </main>
    </>
  );
  const card = { ...base, ai: decodeAi(ai, base.year) };
  return (
    <div className="screen">
      <header className="bar">
        <Link href="/"><Logo /></Link>
        <div className="barform"><UserForm compact /></div>
        <Credit />
      </header>
      <main className="user">
        <CardView card={card} />
      </main>
    </div>
  );
}

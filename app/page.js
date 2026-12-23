import Link from 'next/link';
import Logo from '@/components/Logo';
import CardView from '@/components/CardView';
import UserForm from '@/components/UserForm';
import Credit from '@/components/Credit';
import { getCard } from '@/lib/github';

export const revalidate = 3600;
const HERO = 'xAryes';
const TRY = ['xAryes', 'antfu', 'shadcn', 't3dotgg', 'sindresorhus'];

export default async function Home() {
  const hero = await getCard(HERO).catch(() => null);
  return (
    <div className="screen">
      <header className="bar">
        <Link href="/"><Logo /></Link>
        <Credit />
      </header>
      <main className="home">
        <section className="pitch">
          <h1>Your year on GitHub, on one card.</h1>
          <p className="sub">Type your username. Get a holographic card and a story video of your year, with how much of it you built with Claude Code and Codex.</p>
          <UserForm />
          <div className="try">
            <span>Try</span>
            {TRY.map((l) => <Link key={l} href={`/${l}`}>{l}</Link>)}
          </div>
        </section>
        <section className="hero">
          {hero && <CardView card={hero} share={false} />}
        </section>
      </main>
      <footer className="foot">Numbers from the public calendar on each GitHub profile. Private work counts if “Private contributions” is on in your settings. Not affiliated with GitHub.</footer>
    </div>
  );
}

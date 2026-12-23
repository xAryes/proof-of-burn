import Link from 'next/link';
import Logo from '@/components/Logo';
import UserForm from '@/components/UserForm';

export default function NotFound() {
  return (
    <>
      <header className="bar"><Link href="/"><Logo /></Link></header>
      <main className="main" style={{ paddingTop: 100 }}>
        <h1>No GitHub user by that name</h1>
        <p className="sub">Check the spelling and try again.</p>
        <UserForm autoFocus />
      </main>
    </>
  );
}

import { NAME } from '@/components/name';
import './globals.css';

const site = process.env.NEXT_PUBLIC_SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3950');

export const metadata = {
  metadataBase: new URL(site),
  title: `${NAME}: your GitHub year on a card`,
  description: 'Type your GitHub username and get your year in code on a holographic card. Flip it, post it.',
  openGraph: { title: NAME, description: 'Your GitHub year on a holographic card.', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport = { themeColor: '#efefed' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700&family=Caveat:wght@400;600&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from 'next';
import { Inter, Noto_Serif_JP, Noto_Sans_JP } from 'next/font/google';
import './globals.css';
import { AppBackground } from '@/components/ui/AppBackground';
import { PresenceHeartbeat } from '@/components/profile/PresenceHeartbeat';
import { RankUpWatcher } from '@/components/leaderboard/RankUpWatcher';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const notoSerifJP = Noto_Serif_JP({
  variable: '--font-noto-serif-jp',
  subsets: ['latin'],
  weight: 'variable',
  preload: false,
});

const notoSansJP = Noto_Sans_JP({
  variable: '--font-noto-sans-jp',
  subsets: ['latin'],
  weight: 'variable',
  preload: false,
});

export const metadata: Metadata = {
  title: 'NihongoClimb — 日本語の頂へ',
  description: 'Bora aprender japonês tropa',
  openGraph: {
    title: 'NihongoClimb — 日本語の頂へ',
    description: 'Bora aprender japonês tropa',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'NihongoClimb — 日本語の頂へ',
    description: 'Bora aprender japonês tropa',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${notoSerifJP.variable} ${notoSansJP.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#101114] text-[#E8E8E8] font-sans">
        <AppBackground />
        <PresenceHeartbeat />
        <RankUpWatcher />
        {children}
      </body>
    </html>
  );
}

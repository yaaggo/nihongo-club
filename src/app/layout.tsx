import type { Metadata, Viewport } from 'next';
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

/** Endereço público do site (usado para montar o link absoluto da imagem de compartilhamento). */
function siteUrl() {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured && !/localhost|127.0.0.1/.test(configured)) return configured;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return process.env.NODE_ENV === 'production' ? 'https://nihongo-club.vercel.app' : 'http://localhost:3000';
}

const TITLE = 'NihongoClimb — 日本語の頂へ';
const DESCRIPTION = 'Escale o japonês até a fluência. Estude hiragana, suba de elo e desafie seus amigos.';
const SHARE_IMAGE = { url: '/images/og-image.png', width: 1200, height: 630, alt: 'NihongoClimb — Escale o japonês até a fluência' };

// Pré-visualização do link (Discord, WhatsApp, Telegram, X...): imagem 1200x630 com a logo e a identidade do app.
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: 'NihongoClimb',
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website', siteName: 'NihongoClimb', locale: 'pt_BR', images: [SHARE_IMAGE] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: [SHARE_IMAGE] },
};

// A cor da faixa lateral do cartão no Discord (e da barra do navegador no celular).
export const viewport: Viewport = { themeColor: '#b8323c' };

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

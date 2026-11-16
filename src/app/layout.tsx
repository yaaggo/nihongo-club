import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Serif_JP, Noto_Sans_JP, Playfair_Display } from 'next/font/google';
import './globals.css';
import { SfxUnlock } from '@/components/ui/SfxUnlock';
import { AppBackground } from '@/components/ui/AppBackground';
import { VoiceCredit } from '@/components/ui/VoiceCredit';
import { PresenceHeartbeat } from '@/components/profile/PresenceHeartbeat';
import { RankUpWatcher } from '@/components/leaderboard/RankUpWatcher';
import { siteUrl } from '@/lib/site-url';
import { Analytics } from '@vercel/analytics/next';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

// Fonte serifada dos títulos principais (PageHeading): só o peso Bold do alfabeto latino.
const playfair = Playfair_Display({
  variable: '--font-title',
  subsets: ['latin'],
  weight: '700',
  display: 'swap',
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

const TITLE = 'NihongoClimb — 日本語の頂へ';
const DESCRIPTION = 'Escale o japonês até a fluência. Estude hiragana, suba de elo e desafie seus amigos.';
const SHARE_IMAGE = { url: '/images/og-image.png', width: 1200, height: 630, alt: 'NihongoClimb — Escale o japonês até a fluência' };

// Pré-visualização do link (Discord, WhatsApp, Telegram, X...): imagem 1200x630 com a logo e a identidade do app.
export const metadata: Metadata = {
  metadataBase: siteUrl(),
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
      className={`${inter.variable} ${playfair.variable} ${notoSerifJP.variable} ${notoSansJP.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#101114] text-[#E8E8E8] font-sans">
        <AppBackground />
        <SfxUnlock />
        <PresenceHeartbeat />
        <RankUpWatcher />
        {children}
        <VoiceCredit />
        {/* Estatísticas de visitas da Vercel (gratuito, sem cookies). Só carrega na Vercel, de forma assíncrona; se for bloqueado, o site segue igual. */}
        <Analytics />
      </body>
    </html>
  );
}

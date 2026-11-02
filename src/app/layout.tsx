import type { Metadata } from 'next';
import { Geist, Geist_Mono, Noto_Serif_JP, Noto_Sans_JP } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const notoSerifJP = Noto_Serif_JP({
  variable: '--font-noto-serif-jp',
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  preload: false,
});

const notoSansJP = Noto_Sans_JP({
  variable: '--font-noto-sans-jp',
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  preload: false,
});

export const metadata: Metadata = {
  title: 'Nihongo Club — 日本語クラブ',
  description: 'Aprenda japonês. Supere seus amigos. Plataforma minimalista com estética japonesa noturna.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} ${notoSerifJP.variable} ${notoSansJP.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#0B0C0F] text-[#F1F0ED]">
        {children}
      </body>
    </html>
  );
}

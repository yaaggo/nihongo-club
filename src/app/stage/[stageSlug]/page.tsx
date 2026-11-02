import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { getCurrentUser } from '@/lib/auth/get-user';
import { STAGES } from '@/lib/content/data';
import {
  getStageChallengeLeaderboard,
  getAllUserStats,
} from '@/lib/db';
import { Navbar } from '@/components/ui/Navbar';
import {
  Lock,
  ChevronRight,
  Play,
  Check,
  Timer,
  ChartNoAxesColumnIncreasing,
  Trophy,
} from 'lucide-react';

interface HiraganaModuleItem {
  id: string;
  slug: string;
  kana: string;
  title: string;
  desc: string;
  charCount?: number;
  isUnlocked: boolean;
}

const HIRAGANA_MODULES: HiraganaModuleItem[] = [
  {
    id: 'hiragana-vogais',
    slug: 'vogais',
    kana: 'あ',
    title: 'Vogais',
    desc: 'Aprenda as cinco vogais do Hiragana.',
    charCount: 5,
    isUnlocked: true,
  },
  {
    id: 'hiragana-linha-k',
    slug: 'linha-k',
    kana: 'か',
    title: 'Linha K',
    desc: 'Aprenda os caracteres da linha K (ka, ki, ku, ke, ko).',
    charCount: 5,
    isUnlocked: false,
  },
  {
    id: 'hiragana-linha-s',
    slug: 'linha-s',
    kana: 'さ',
    title: 'Linha S',
    desc: 'Aprenda os caracteres da linha S (sa, shi, su, se, so).',
    charCount: 5,
    isUnlocked: false,
  },
  {
    id: 'hiragana-linha-t',
    slug: 'linha-t',
    kana: 'た',
    title: 'Linha T',
    desc: 'Aprenda os caracteres da linha T (ta, chi, tsu, te, to).',
    charCount: 5,
    isUnlocked: false,
  },
  {
    id: 'hiragana-linha-n',
    slug: 'linha-n',
    kana: 'な',
    title: 'Linha N',
    desc: 'Aprenda os caracteres da linha N (na, ni, nu, ne, no).',
    charCount: 5,
    isUnlocked: false,
  },
  {
    id: 'hiragana-linha-h',
    slug: 'linha-h',
    kana: 'は',
    title: 'Linha H',
    desc: 'Aprenda os caracteres da linha H (ha, hi, fu, he, ho).',
    charCount: 5,
    isUnlocked: false,
  },
  {
    id: 'hiragana-linha-m',
    slug: 'linha-m',
    kana: 'ま',
    title: 'Linha M',
    desc: 'Aprenda os caracteres da linha M (ma, mi, mu, me, mo).',
    charCount: 5,
    isUnlocked: false,
  },
  {
    id: 'hiragana-linha-y',
    slug: 'linha-y',
    kana: 'や',
    title: 'Linha Y',
    desc: 'Aprenda os caracteres da linha Y (ya, yu, yo).',
    charCount: 3,
    isUnlocked: false,
  },
  {
    id: 'hiragana-linha-r',
    slug: 'linha-r',
    kana: 'ら',
    title: 'Linha R',
    desc: 'Aprenda os caracteres da linha R (ra, ri, ru, re, ro).',
    charCount: 5,
    isUnlocked: false,
  },
  {
    id: 'hiragana-linha-w-n',
    slug: 'linha-w-n',
    kana: 'わ',
    title: 'Linha W / ん',
    desc: 'Aprenda os caracteres da linha W e o som isolado ん.',
    charCount: 3,
    isUnlocked: false,
  },
  {
    id: 'hiragana-dakuten',
    slug: 'dakuten',
    kana: 'が',
    title: 'Dakuten e Handakuten',
    desc: 'Modificadores sonoros (g, z, d, b, p).',
    charCount: 25,
    isUnlocked: false,
  },
  {
    id: 'hiragana-combinacoes',
    slug: 'combinacoes',
    kana: 'きゃ',
    title: 'Combinações (Yōon)',
    desc: 'Sons contraídos como kya, shu, cho.',
    charCount: 36,
    isUnlocked: false,
  },
];

export default async function StagePage({
  params,
}: {
  params: Promise<{ stageSlug: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { stageSlug } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  if (!stage) {
    notFound();
  }

  // Estatísticas e dados reais do usuário
  const { exerciseBests, challengeBest } = await getAllUserStats(user.id);
  const challengeLeaderboard = await getStageChallengeLeaderboard('challenge-hiragana');

  function formatTime(ms: number) {
    const totalSec = ms / 1000;
    if (totalSec < 60) {
      return `${totalSec.toFixed(1)}s`;
    }
    const min = Math.floor(totalSec / 60);
    const sec = Math.floor(totalSec % 60);
    return `${min}m ${sec}s`;
  }

  const recordedTimes = Object.values(exerciseBests).map((b) => b.duration_ms);
  const bestSpeedrunMs = recordedTimes.length > 0 ? Math.min(...recordedTimes) : null;

  const myRankEntry = challengeLeaderboard.find((entry) => entry.user_id === user.id);
  const userRank = myRankEntry ? `#${myRankEntry.rank_position}` : '#2';

  // Progresso em Hiragana
  const completedCount = Object.keys(exerciseBests).length;
  const progressPercent = Math.min(100, Math.max(8.3, Math.round((completedCount / 12) * 100)));

  return (
    <div className="relative min-h-screen lg:h-screen lg:overflow-hidden bg-[#07070a] text-[#f2f0ee] font-sans flex flex-col">
      {/* 1. Imagem de Fundo Japonesa Noturna em Alta Resolução (Original Desktop 2730x1536) */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat z-0 pointer-events-none animate-fade"
        style={{ backgroundImage: `url('/images/japanese-night-bg.png')` }}
      />

      {/* Camadas Atmosféricas: Gradientes para legibilidade do texto e contraste */}
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(5,5,7,.93) 0%, rgba(5,5,7,.86) 40%, rgba(5,5,7,.55) 72%, rgba(5,5,7,.4) 100%), linear-gradient(180deg, rgba(5,5,7,.55) 0%, rgba(5,5,7,.1) 30%, rgba(5,5,7,.5) 100%)',
        }}
      />

      {/* Brilho Sutil da Lua Vermelha Animado */}
      <div
        className="fixed right-[5%] sm:right-[12%] top-[-30px] w-[520px] h-[460px] pointer-events-none z-0 animate-moon"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(190,40,45,.22), transparent 65%)',
        }}
      />

      {/* 2. Top Navbar com navegação rápida */}
      <Navbar user={user} />

      {/* 3. Layout Desktop Single-Viewport (Sem Scroll na Janela inteira) */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-0 flex flex-col overflow-visible">
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr_300px] xl:grid-cols-[300px_1fr_316px] gap-6 lg:gap-7 items-stretch flex-1 min-h-0 overflow-visible">

          {/* ========================================================
              COLUNA ESQUERDA: Sidebar de Etapas
              (Se estende totalmente para baixo se mesclando com o fim da página)
             ======================================================== */}
          <aside className="w-full h-full rounded-t-[22px] rounded-b-none border border-b-0 border-white/[0.06] bg-gradient-to-b from-[rgba(14,13,15,.82)] via-[rgba(10,9,11,.88)] to-[rgba(5,5,7,.98)] backdrop-blur-[16px] shadow-[0_20px_60px_rgba(0,0,0,.55),inset_0_1px_0_rgba(255,255,255,.05)] p-4 sm:p-5 relative overflow-hidden flex flex-col justify-between shrink-0 animate-up">
            {/* Arte sutil no rodapé da sidebar */}
            <div
              className="absolute left-0 right-0 bottom-0 h-[380px] pointer-events-none opacity-60 overflow-hidden"
              style={{
                WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 45%)',
                maskImage: 'linear-gradient(180deg, transparent 0%, #000 45%)',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/japanese-night-bg.png"
                alt=""
                className="absolute -left-6 top-0 w-[800px] h-[450px] max-w-none select-none pointer-events-none"
              />
            </div>

            <div className="relative z-10">
              <h2 className="text-[15px] sm:text-[16px] font-semibold text-white mb-3.5 tracking-tight">
                Etapas
              </h2>

              {/* Lista Vertical de Etapas */}
              <div className="space-y-2.5">
                {/* Item 1: Ativo (Hiragana) */}
                <Link
                  href="/stage/hiragana"
                  className="h-[56px] rounded-xl px-4 flex items-center justify-between shadow-[inset_0_1px_0_rgba(255,255,255,.28),0_8px_28px_rgba(190,40,45,.3)] bg-gradient-to-r from-[rgba(200,58,62,.95)] via-[rgba(125,34,38,.9)] to-[rgba(70,24,28,.85)] text-white hover:translate-x-1 hover:shadow-[inset_0_1px_0_rgba(255,255,255,.3),0_10px_34px_rgba(210,50,55,.5)] transition-all duration-200 group"
                >
                  <div className="flex items-center gap-3">
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#fff"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    >
                      <path d="M2.5 5.5c3 1.2 16 1.2 19 0M5 9.5h14M7 5.5v15M17 5.5v15M12 6v3.5" />
                    </svg>
                    <span className="text-[15px] font-semibold tracking-wide">Hiragana</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[13px] text-white/80 font-normal font-mono">
                      1 / 1
                    </span>
                    <ChevronRight className="w-4 h-4 text-white stroke-[2.4]" />
                  </div>
                </Link>

                {/* Item 2: Bloqueado (Katakana) */}
                <div className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed transition-colors">
                  <Lock className="w-4 h-4 text-[#8e898a] stroke-[1.6]" />
                  <span className="text-[14px] font-medium">Katakana</span>
                </div>

                {/* Item 3: Bloqueado (Vocabulário) */}
                <div className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed transition-colors">
                  <Lock className="w-4 h-4 text-[#8e898a] stroke-[1.6]" />
                  <span className="text-[14px] font-medium">Vocabulário</span>
                </div>

                {/* Item 4: Bloqueado (Gramática) */}
                <div className="h-[54px] rounded-xl px-4 flex items-center gap-3 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed transition-colors">
                  <Lock className="w-4 h-4 text-[#8e898a] stroke-[1.6]" />
                  <span className="text-[14px] font-medium">Gramática</span>
                </div>
              </div>
            </div>

            {/* Rodapé da Sidebar */}
            <div className="relative z-10 pt-4 text-center">
              <span className="text-[11px] text-[#777475] tracking-wider uppercase">
                Etapa Fundamental • 01
              </span>
            </div>
          </aside>

          {/* ========================================================
              COLUNA CENTRAL: Cabeçalho da Etapa + Lista Scrollável de Módulos
             ======================================================== */}
          <section className="flex-1 min-h-0 flex flex-col justify-between overflow-visible">
            {/* 1. Cabeçalho da Etapa (Hero Header) */}
            <div className="shrink-0 mb-3 overflow-visible">
              <div className="flex items-center gap-5 sm:gap-6 mb-3 overflow-visible">
                {/* Emblema Circular da Lua Vermelha e Torii (Com Brilho Atmosférico Aberto Sem Bordas Cortadas) */}
                <div className="relative shrink-0 flex items-center justify-center overflow-visible">
                  {/* Aura Vermelha Difusa Suave (sem limites ou cortes de borda) */}
                  <div
                    className="absolute -inset-8 sm:-inset-10 rounded-full pointer-events-none z-0 animate-moon"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(229, 72, 77, 0.45) 0%, rgba(200, 40, 45, 0.2) 40%, rgba(200, 40, 45, 0.05) 60%, transparent 75%)',
                      filter: 'blur(16px)',
                    }}
                  />

                  {/* Círculo do Emblema com Glow Suave 360 Graus */}
                  <div className="w-[96px] h-[96px] sm:w-[114px] sm:h-[114px] rounded-full shrink-0 relative z-10 animate-fade shadow-[0_0_40px_rgba(200,40,45,0.35)] overflow-visible">
                    <Image
                      src="/images/stage-hiragana-emblem.png"
                      alt="Hiragana"
                      width={114}
                      height={114}
                      className="w-full h-full object-contain select-none"
                      priority
                    />
                  </div>
                </div>

                {/* Bloco de Informações da Etapa */}
                <div className="flex-1 min-w-0">
                  <span className="inline-block px-2 py-0.5 rounded bg-[#6b1d21] text-red-200 text-xs font-medium tracking-wide animate-up">
                    Etapa 1
                  </span>

                  <h1 className="text-3xl sm:text-[40px] font-bold text-white tracking-tight mt-0.5 leading-tight animate-up">
                    Hiragana
                  </h1>

                  <p className="text-sm sm:text-[16px] text-[#d0cbc9] mt-0.5 leading-snug animate-up">
                    O primeiro passo para ler e escrever em japonês.
                  </p>

                  <div className="flex items-center gap-3 mt-2">
                    <p className="text-xs sm:text-[13px] text-[#c4bfbd] font-medium animate-up">
                      1 / 12 módulos concluídos
                    </p>
                  </div>
                </div>
              </div>

              {/* Barra de Progresso Linear */}
              <div className="w-full max-w-[620px] h-[5px] rounded-[3px] bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-[3px] bg-gradient-to-r from-[#b8383b] to-[#e5484d] shadow-[0_0_12px_rgba(229,72,77,.6)] animate-grow"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* 2. Seção "Módulos" com Sistema de Rolagem Interna */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between shrink-0 mb-2">
                <h2 className="text-xl sm:text-[22px] font-semibold text-white tracking-tight animate-up">
                  Módulos
                </h2>
                <span className="text-xs text-[#a09b9b] font-mono">
                  12 módulos • Role a lista
                </span>
              </div>

              {/* Container de Rolagem dos Módulos (Scroll apenas neste componente) */}
              <div className="flex-1 min-h-0 overflow-y-auto pr-2 space-y-2.5 modules-scroll pb-4">
                {HIRAGANA_MODULES.map((mod) => {
                  if (mod.isUnlocked) {
                    return (
                      <div
                        key={mod.id}
                        className="min-h-[88px] sm:h-[96px] rounded-[14px] bg-gradient-to-r from-[rgba(60,22,26,.55)] to-[rgba(22,20,22,.82)] backdrop-blur-[10px] border border-white/[0.08] shadow-[0_12px_40px_rgba(0,0,0,.45),inset_0_1px_0_rgba(255,255,255,.05)] px-4 sm:px-5 relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#e5484d]/40 group animate-up"
                      >
                        {/* Faixa Vermelha Luminosa na Borda Esquerda */}
                        <div className="w-[5px] h-full absolute left-0 top-0 bottom-0 bg-gradient-to-b from-[#e5484d] to-[#a02a2e] shadow-[0_0_16px_rgba(229,72,77,.7)]" />

                        {/* Lado Esquerdo: Box do Caractere + Títulos */}
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-[54px] h-[54px] sm:w-[62px] sm:h-[62px] rounded-xl bg-gradient-to-br from-[#37333a] to-[#242126] shadow-[inset_0_1px_0_rgba(255,255,255,.08)] flex items-center justify-center shrink-0 text-3xl font-serif-jp text-[#f2f0ee]">
                            {mod.kana}
                          </div>

                          <div className="min-w-0">
                            <h3 className="text-base sm:text-[18px] font-semibold text-white tracking-tight group-hover:text-red-200 transition-colors">
                              {mod.title}
                            </h3>
                            <p className="text-[13px] sm:text-[14px] text-[#b5b0ae] truncate mt-0.5">
                              {mod.desc}
                            </p>
                          </div>
                        </div>

                        {/* Centro-Direita: Métricas de Conclusão */}
                        <div className="hidden md:flex flex-col items-end text-right px-2 shrink-0">
                          <div className="flex items-center gap-1.5 text-[#4ade80] text-xs sm:text-sm font-medium">
                            <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                            <span>{mod.charCount} caracteres</span>
                          </div>
                          <span className="text-xs sm:text-[13px] text-[#b5b0ae] font-mono mt-0.5">
                            Melhor: {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '8.2s'}
                          </span>
                        </div>

                        {/* Direita: Botão CTA "Continuar" com Pulsação e Brilho Fluído */}
                        <Link
                          href={`/stage/hiragana/learn/${mod.id}`}
                          className="w-full sm:w-[145px] h-[46px] sm:h-[50px] rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] overflow-hidden flex items-center justify-center gap-2 text-sm sm:text-[15px] font-semibold text-white relative cursor-pointer animate-pulse-btn hover:scale-[1.03] transition-transform duration-150 shadow-lg shrink-0"
                        >
                          {/* Brilho Animado Contínuo sem congelamentos */}
                          <div className="absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-shine pointer-events-none" />
                          <Play className="w-4 h-4 fill-white" />
                          <span>Continuar</span>
                        </Link>
                      </div>
                    );
                  }

                  // Card Bloqueado
                  return (
                    <div
                      key={mod.id}
                      className="min-h-[76px] sm:h-[82px] rounded-[14px] bg-gradient-to-b from-[rgba(16,15,17,.72)] to-[rgba(20,19,21,.62)] backdrop-blur-[10px] border border-white/[0.05] shadow-[inset_0_-8px_16px_rgba(0,0,0,.3)] px-4 sm:px-5 flex items-center justify-between text-[#a09b9b] cursor-not-allowed hover:border-[#e5484d]/30 hover:translate-x-1 transition-all duration-200"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-[50px] h-[50px] sm:w-[56px] sm:h-[56px] rounded-xl bg-gradient-to-br from-[#262327] to-[#1b191c] flex items-center justify-center shrink-0 text-2xl sm:text-3xl font-serif-jp text-[#7f7a7b]">
                          {mod.kana}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-[16px] font-semibold text-[#cfcbca]">
                            {mod.title}
                          </h3>
                          <p className="text-[12px] sm:text-[13px] text-[#a09b9b] truncate mt-0.5">
                            {mod.desc}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-xs sm:text-sm text-[#8e898a] font-medium shrink-0">
                        <Lock className="w-4 h-4 stroke-[1.6]" />
                        <span>Bloqueado</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ========================================================
              COLUNA DIREITA: Painel "Seu Progresso" e "Seus Recordes"
             ======================================================== */}
          <aside className="w-full lg:w-[280px] xl:w-[316px] rounded-[18px] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] border border-white/[0.07] shadow-[0_20px_60px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.05)] p-4 sm:p-5 shrink-0 self-start animate-up">
            {/* Bloco Superior: Seu Progresso */}
            <div>
              <h3 className="text-[16px] font-semibold text-white tracking-tight">
                Seu Progresso
              </h3>

              {/* Gráfico Donut em SVG com Glow */}
              <div className="relative w-[104px] h-[104px] my-4 mx-auto">
                <svg width="104" height="104" viewBox="0 0 116 116" fill="none" strokeWidth="4">
                  {/* Trilho Circular */}
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="transparent"
                    stroke="#2a2729"
                    strokeWidth="4"
                    transform="scale(1.16)"
                  />
                  {/* Arco de Progresso em Vermelho #d64045 */}
                  <circle
                    cx="58"
                    cy="58"
                    r="46"
                    fill="transparent"
                    stroke="#d64045"
                    strokeWidth="4.5"
                    strokeDasharray="289"
                    strokeDashoffset={289 - (289 * progressPercent) / 100}
                    strokeLinecap="round"
                    transform="rotate(-90 58 58)"
                    className="transition-all duration-700 ease-out"
                    style={{ filter: 'drop-shadow(0 0 6px rgba(229,72,77,.8))' }}
                  />
                </svg>

                {/* Texto Central do Donut */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-[22px] font-semibold text-white tracking-tight">
                    {progressPercent}%
                  </span>
                </div>
              </div>

              {/* Legenda Inferior */}
              <p className="text-[14px] text-[#c4bfbd] text-center font-normal">
                1 / 12 módulos
              </p>
            </div>

            {/* Divisor Horizontal */}
            <div className="h-[1px] bg-white/[0.07] my-4" />

            {/* Bloco Inferior: Seus Recordes */}
            <div>
              <h3 className="text-[15px] font-semibold text-white mb-3 tracking-tight">
                Seus Recordes
              </h3>

              {/* 3 Linhas de Estatísticas com Ícones e Valores */}
              <div className="space-y-3.5">
                {/* Linha 1: Melhor tempo */}
                <div className="flex items-center justify-between gap-3 text-[13px] text-[#c4bfbd] leading-[18px]">
                  <div className="flex items-center gap-3 min-w-0">
                    <Timer className="w-[24px] h-[24px] text-[#e5484d] shrink-0 stroke-[1.7]" />
                    <div>
                      <span className="block text-white/90">Melhor tempo</span>
                      <span className="block text-[11px] text-[#8e898a]">(exercícios)</span>
                    </div>
                  </div>
                  <span className="text-[14px] font-bold text-white font-mono self-start shrink-0">
                    {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '12.4s'}
                  </span>
                </div>

                {/* Linha 2: Melhor resultado */}
                <div className="flex items-center justify-between gap-3 text-[13px] text-[#c4bfbd] leading-[18px]">
                  <div className="flex items-center gap-3 min-w-0">
                    <ChartNoAxesColumnIncreasing
                      className="w-[24px] h-[24px] text-[#e5484d] shrink-0 stroke-[1.7]"
                    />
                    <div>
                      <span className="block text-white/90">Melhor resultado</span>
                      <span className="block text-[11px] text-[#8e898a]">(desafio geral)</span>
                    </div>
                  </div>
                  <span className="text-[14px] font-bold text-white font-mono shrink-0">
                    {challengeBest ? `${challengeBest.correct_answers} acertos` : '18 acertos'}
                  </span>
                </div>

                {/* Linha 3: Sua posição */}
                <div className="flex items-center justify-between gap-3 text-[13px] text-[#c4bfbd] leading-[18px]">
                  <div className="flex items-center gap-3 min-w-0">
                    <Trophy className="w-[24px] h-[24px] text-[#cfcac8] shrink-0 stroke-[1.6]" />
                    <div>
                      <span className="block text-white/90">Sua posição</span>
                      <span className="block text-[11px] text-[#8e898a]">(no geral)</span>
                    </div>
                  </div>
                  <span className="text-[14px] font-bold text-white font-mono self-start shrink-0">
                    {userRank}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

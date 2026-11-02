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
  Flame,
  ArrowRight,
} from 'lucide-react';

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
    <div className="relative min-h-screen bg-[#07070a] text-[#f2f0ee] overflow-x-hidden font-sans">
      {/* 1. Imagem de Fundo Japonesa Noturna em Alta Qualidade (2K) */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat z-0 animate-fade"
        style={{ backgroundImage: `url('/images/japanese-night-bg.png')` }}
      />

      {/* Camadas Atmosféricas: Gradientes cruzados para legibilidade e imersão */}
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(5,5,7,.93) 0%, rgba(5,5,7,.86) 40%, rgba(5,5,7,.55) 72%, rgba(5,5,7,.4) 100%), linear-gradient(180deg, rgba(5,5,7,.55) 0%, rgba(5,5,7,.1) 30%, rgba(5,5,7,.5) 100%)',
        }}
      />

      {/* Brilho Suave da Lua Vermelha Animado */}
      <div
        className="fixed right-[5%] sm:right-[12%] top-[-30px] w-[520px] h-[460px] pointer-events-none z-0 animate-moon"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(190,40,45,.22), transparent 65%)',
        }}
      />

      {/* 2. Top Navbar com cabeçalho refinado */}
      <Navbar user={user} />

      {/* 3. Grid Principal Desktop-first de 3 Colunas Assimétricas */}
      <main className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 pt-4 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr_316px] gap-8 items-start">
          
          {/* ========================================================
              COLUNA ESQUERDA: Sidebar de Etapas
             ======================================================== */}
          <aside className="w-full rounded-[22px] bg-gradient-to-b from-[rgba(14,13,15,.78)] to-[rgba(8,8,10,.86)] backdrop-blur-[16px] border border-white/[0.06] shadow-[0_20px_60px_rgba(0,0,0,.55),inset_0_1px_0_rgba(255,255,255,.05)] p-5 relative overflow-hidden animate-up">
            {/* Imagem sutil no rodapé da sidebar revelando a árvore e o Torii */}
            <div
              className="absolute left-0 right-0 bottom-0 h-[480px] pointer-events-none opacity-80 overflow-hidden"
              style={{
                WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 45%)',
                maskImage: 'linear-gradient(180deg, transparent 0%, #000 45%)',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/japanese-night-bg.png"
                alt=""
                className="absolute -left-3 top-0 w-[1000px] h-[563px] max-w-none select-none"
              />
            </div>

            <h2 className="relative z-10 text-[16px] font-semibold text-white mb-4 tracking-tight">
              Etapas
            </h2>

            {/* Lista Vertical de Etapas */}
            <div className="relative z-10 space-y-3">
              {/* Item 1: Ativo (Hiragana) */}
              <Link
                href="/stage/hiragana"
                className="h-[62px] rounded-xl px-4 flex items-center justify-between shadow-[inset_0_1px_0_rgba(255,255,255,.28),0_8px_28px_rgba(190,40,45,.3)] hover:translate-x-1 hover:shadow-[inset_0_1px_0_rgba(255,255,255,.3),0_10px_34px_rgba(210,50,55,.5)] transition-all duration-250 cursor-pointer"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(200,58,62,.95) 0%, rgba(125,34,38,.9) 55%, rgba(70,24,28,.85) 100%)',
                }}
              >
                <div className="flex items-center gap-3.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/torii-icon.png"
                    alt="Torii"
                    className="w-[26px] h-[26px] object-contain drop-shadow"
                  />
                  <span className="text-[15px] font-semibold text-white tracking-tight">
                    Hiragana
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[14px] text-white/80 font-normal font-mono">
                    1 / 1
                  </span>
                  <ChevronRight className="w-[18px] h-[18px] text-white stroke-[2.4]" />
                </div>
              </Link>

              {/* Item 2: Bloqueado (Katakana) */}
              <div className="h-[62px] rounded-xl px-4 flex items-center gap-3.5 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed hover:border-red-500/30 hover:text-[#b9b3b3] transition-all duration-250">
                <Lock className="w-5 h-5 text-[#8e898a] stroke-[1.6]" />
                <span className="text-[15px] font-medium">Katakana</span>
              </div>

              {/* Item 3: Bloqueado (Vocabulário) */}
              <div className="h-[62px] rounded-xl px-4 flex items-center gap-3.5 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed hover:border-red-500/30 hover:text-[#b9b3b3] transition-all duration-250">
                <Lock className="w-5 h-5 text-[#8e898a] stroke-[1.6]" />
                <span className="text-[15px] font-medium">Vocabulário</span>
              </div>

              {/* Item 4: Bloqueado (Gramática) */}
              <div className="h-[62px] rounded-xl px-4 flex items-center gap-3.5 bg-gradient-to-b from-[rgba(12,12,14,.72)] to-[rgba(18,17,19,.6)] border border-white/[0.05] shadow-[inset_0_-6px_12px_rgba(0,0,0,.35)] text-[#8e898a] cursor-not-allowed hover:border-red-500/30 hover:text-[#b9b3b3] transition-all duration-250">
                <Lock className="w-5 h-5 text-[#8e898a] stroke-[1.6]" />
                <span className="text-[15px] font-medium">Gramática</span>
              </div>
            </div>
          </aside>

          {/* ========================================================
              COLUNA CENTRAL: Cabeçalho da Etapa + Lista de Módulos
             ======================================================== */}
          <section className="w-full">
            {/* 1. Cabeçalho da Etapa (Hero Header) */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-6 mb-8">
              {/* Emblema Circular da Lua Vermelha e Torii */}
              <div className="w-[124px] h-[124px] sm:w-[136px] sm:h-[136px] rounded-full overflow-hidden bg-black shadow-[0_0_50px_rgba(200,40,45,.35)] shrink-0 animate-fade relative border border-white/10">
                <Image
                  src="/images/stage-hiragana-emblem.png"
                  alt="Hiragana Emblema"
                  width={136}
                  height={136}
                  className="w-full h-full object-cover"
                  priority
                />
              </div>

              {/* Bloco de Informações */}
              <div className="flex-1 min-w-0">
                <span className="inline-block px-2 py-0.5 rounded bg-[#6b1d21] text-red-200 text-xs font-medium tracking-wide animate-up">
                  Etapa 1
                </span>

                <h1 className="text-4xl sm:text-[46px] font-bold text-white tracking-tight mt-1 animate-up">
                  Hiragana
                </h1>

                <p className="text-base sm:text-[18px] text-[#d0cbc9] mt-1 animate-up">
                  O primeiro passo para ler e escrever em japonês.
                </p>

                <p className="text-sm text-[#c4bfbd] mt-3 font-medium animate-up">
                  1 / 12 módulos concluídos
                </p>

                {/* Barra de Progresso Linear */}
                <div className="w-full max-w-[580px] h-[5px] rounded-[3px] bg-white/10 overflow-hidden mt-3">
                  <div
                    className="h-full rounded-[3px] bg-gradient-to-r from-[#b8383b] to-[#e5484d] shadow-[0_0_12px_rgba(229,72,77,.6)] animate-grow"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 2. Seção "Módulos" */}
            <div>
              <h2 className="text-2xl font-semibold text-white mb-4 tracking-tight animate-up">
                Módulos
              </h2>

              <div className="space-y-3.5">
                {/* Card 1 — Módulo Ativo: Vogais */}
                <div className="min-h-[96px] sm:h-[107px] rounded-[14px] bg-gradient-to-r from-[rgba(60,22,26,.55)] to-[rgba(22,20,22,.82)] backdrop-blur-[10px] border border-white/[0.08] shadow-[0_12px_40px_rgba(0,0,0,.45),inset_0_1px_0_rgba(255,255,255,.05)] p-4 sm:px-6 relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all duration-300 hover:-translate-y-1 hover:border-[#e5484d]/40 group animate-up">
                  {/* Faixa Vermelha Luminosa na Borda Esquerda */}
                  <div className="w-[6px] h-full absolute left-0 top-0 bottom-0 bg-gradient-to-b from-[#e5484d] to-[#a02a2e] shadow-[0_0_16px_rgba(229,72,77,.7)]" />

                  {/* Lado Esquerdo: Box do Caractere + Títulos */}
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-[60px] h-[60px] sm:w-[72px] sm:h-[72px] rounded-xl bg-gradient-to-br from-[#37333a] to-[#242126] shadow-[inset_0_1px_0_rgba(255,255,255,.08)] flex items-center justify-center shrink-0 text-3xl sm:text-4xl font-serif-jp text-[#f2f0ee]">
                      あ
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-lg sm:text-[20px] font-semibold text-white tracking-tight group-hover:text-red-200 transition-colors">
                        Vogais
                      </h3>
                      <p className="text-[14px] sm:text-[15px] text-[#b5b0ae] truncate mt-0.5">
                        Aprenda as cinco vogais do Hiragana.
                      </p>
                    </div>
                  </div>

                  {/* Centro-Direita: Métricas de Conclusão */}
                  <div className="hidden md:flex flex-col items-end text-right px-2">
                    <div className="flex items-center gap-1.5 text-[#4ade80] text-sm font-medium">
                      <Check className="w-4 h-4 stroke-[2.6]" />
                      <span>5 caracteres</span>
                    </div>
                    <span className="text-sm text-[#b5b0ae] font-mono mt-0.5">
                      Melhor: {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '8.2s'}
                    </span>
                  </div>

                  {/* Direita: Botão CTA "Continuar" com Pulsação e Brilho */}
                  <Link
                    href="/stage/hiragana/learn/hiragana-vogais"
                    className="w-full sm:w-[159px] h-[50px] sm:h-[56px] rounded-[10px] bg-gradient-to-b from-[#e0484d] to-[#c23439] overflow-hidden flex items-center justify-center gap-2.5 text-base sm:text-[17px] font-semibold text-white relative cursor-pointer animate-pulse-btn hover:scale-[1.04] transition-transform duration-200 shadow-lg shrink-0"
                  >
                    {/* Brilho Animado Varrendo o Botão */}
                    <div className="absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-shine pointer-events-none" />
                    <Play className="w-[18px] h-[18px] fill-white" />
                    <span>Continuar</span>
                  </Link>
                </div>

                {/* Card 2 — Módulo Bloqueado: Linha K */}
                <div className="min-h-[86px] sm:h-[98px] rounded-[14px] bg-gradient-to-b from-[rgba(16,15,17,.72)] to-[rgba(20,19,21,.62)] backdrop-blur-[10px] border border-white/[0.05] shadow-[inset_0_-8px_16px_rgba(0,0,0,.3)] p-4 sm:px-6 flex items-center justify-between text-[#a09b9b] cursor-not-allowed hover:border-[#e5484d]/30 hover:translate-x-1 transition-all duration-300">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-[60px] h-[60px] sm:w-[72px] sm:h-[72px] rounded-xl bg-gradient-to-br from-[#262327] to-[#1b191c] flex items-center justify-center shrink-0 text-3xl sm:text-4xl font-serif-jp text-[#7f7a7b]">
                      か
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-[18px] font-semibold text-[#cfcbca]">
                        Linha K
                      </h3>
                      <p className="text-[14px] sm:text-[15px] text-[#a09b9b] truncate mt-0.5">
                        Aprenda os caracteres da linha K.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 text-sm sm:text-base text-[#8e898a] font-medium shrink-0">
                    <Lock className="w-5 h-5 stroke-[1.6]" />
                    <span>Bloqueado</span>
                  </div>
                </div>

                {/* Card 3 — Módulo Bloqueado: Linha S */}
                <div className="min-h-[86px] sm:h-[94px] rounded-[14px] bg-gradient-to-b from-[rgba(16,15,17,.72)] to-[rgba(20,19,21,.62)] backdrop-blur-[10px] border border-white/[0.05] shadow-[inset_0_-8px_16px_rgba(0,0,0,.3)] p-4 sm:px-6 flex items-center justify-between text-[#a09b9b] cursor-not-allowed hover:border-[#e5484d]/30 hover:translate-x-1 transition-all duration-300">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-[60px] h-[60px] sm:w-[72px] sm:h-[72px] rounded-xl bg-gradient-to-br from-[#262327] to-[#1b191c] flex items-center justify-center shrink-0 text-3xl sm:text-4xl font-serif-jp text-[#7f7a7b]">
                      さ
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-[18px] font-semibold text-[#cfcbca]">
                        Linha S
                      </h3>
                      <p className="text-[14px] sm:text-[15px] text-[#a09b9b] truncate mt-0.5">
                        Aprenda os caracteres da linha S.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 text-sm sm:text-base text-[#8e898a] font-medium shrink-0">
                    <Lock className="w-5 h-5 stroke-[1.6]" />
                    <span>Bloqueado</span>
                  </div>
                </div>

                {/* Card 4 — Módulo Bloqueado: Linha T */}
                <div className="min-h-[86px] sm:h-[94px] rounded-[14px] bg-gradient-to-b from-[rgba(16,15,17,.72)] to-[rgba(20,19,21,.62)] backdrop-blur-[10px] border border-white/[0.05] shadow-[inset_0_-8px_16px_rgba(0,0,0,.3)] p-4 sm:px-6 flex items-center justify-between text-[#a09b9b] cursor-not-allowed hover:border-[#e5484d]/30 hover:translate-x-1 transition-all duration-300">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-[60px] h-[60px] sm:w-[72px] sm:h-[72px] rounded-xl bg-gradient-to-br from-[#262327] to-[#1b191c] flex items-center justify-center shrink-0 text-3xl sm:text-4xl font-serif-jp text-[#7f7a7b]">
                      た
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base sm:text-[18px] font-semibold text-[#cfcbca]">
                        Linha T
                      </h3>
                      <p className="text-[14px] sm:text-[15px] text-[#a09b9b] truncate mt-0.5">
                        Aprenda os caracteres da linha T.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 text-sm sm:text-base text-[#8e898a] font-medium shrink-0">
                    <Lock className="w-5 h-5 stroke-[1.6]" />
                    <span>Bloqueado</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Acesso rápido aos Speedruns e Desafio Geral da Etapa */}
            <div className="mt-8 pt-6 border-t border-white/5 flex flex-col sm:flex-row gap-3">
              <Link
                href="/stage/hiragana/exercise/speedrun-vogais"
                className="flex-1 p-4 rounded-xl bg-[#121215]/60 hover:bg-[#16161a] border border-white/5 hover:border-red-500/30 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-red-950/40 border border-red-500/20 flex items-center justify-center text-[#e5484d]">
                    <Timer className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-white block">Speedrun das Vogais</span>
                    <span className="text-xs text-[#a09b9b]">Teste sua velocidade sem erros</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition-colors" />
              </Link>

              <Link
                href="/stage/hiragana/challenge/challenge-hiragana"
                className="flex-1 p-4 rounded-xl bg-[#121215]/60 hover:bg-[#16161a] border border-white/5 hover:border-red-500/30 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-red-950/40 border border-red-500/20 flex items-center justify-center text-[#e5484d]">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-white block">Desafio Geral</span>
                    <span className="text-xs text-[#a09b9b]">Dispute a Leaderboard</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition-colors" />
              </Link>
            </div>
          </section>

          {/* ========================================================
              COLUNA DIREITA: Painel "Seu Progresso" e "Seus Recordes"
             ======================================================== */}
          <aside className="w-full lg:w-[316px] rounded-[18px] bg-gradient-to-b from-[rgba(18,16,18,.82)] to-[rgba(10,9,11,.88)] backdrop-blur-[14px] border border-white/[0.07] shadow-[0_20px_60px_rgba(0,0,0,.5),inset_0_1px_0_rgba(255,255,255,.05)] p-5 lg:mt-[170px] animate-up">
            {/* Bloco Superior: Seu Progresso */}
            <div>
              <h3 className="text-[17px] font-semibold text-white tracking-tight">
                Seu Progresso
              </h3>

              {/* Gráfico Donut em SVG com Glow e Animação */}
              <div className="relative w-[116px] h-[116px] my-5 mx-auto">
                <svg width="116" height="116" viewBox="0 0 116 116" fill="none" strokeWidth="4">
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
                    className="transition-all duration-1000 ease-out"
                    style={{ filter: 'drop-shadow(0 0 6px rgba(229,72,77,.8))' }}
                  />
                </svg>

                {/* Texto Central do Donut */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-[25px] font-semibold text-white tracking-tight">
                    {progressPercent}%
                  </span>
                </div>
              </div>

              {/* Legenda Inferior */}
              <p className="text-[15px] text-[#c4bfbd] text-center font-normal">
                1 / 12 módulos
              </p>
            </div>

            {/* Divisor Horizontal */}
            <div className="h-[1px] bg-white/[0.07] my-5" />

            {/* Bloco Inferior: Seus Recordes */}
            <div>
              <h3 className="text-[16px] font-semibold text-white mb-4 tracking-tight">
                Seus Recordes
              </h3>

              {/* 3 Linhas de Estatísticas com Ícones e Valores */}
              <div className="space-y-4">
                {/* Linha 1: Melhor tempo */}
                <div className="flex items-center justify-between gap-3 text-[14px] text-[#c4bfbd] leading-[19px]">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Timer className="w-[28px] h-[28px] text-[#e5484d] shrink-0 stroke-[1.7]" />
                    <div>
                      <span className="block text-white/90">Melhor tempo</span>
                      <span className="block text-xs text-[#8e898a]">(exercícios)</span>
                    </div>
                  </div>
                  <span className="text-[15px] font-bold text-white font-mono self-start shrink-0">
                    {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '12.4s'}
                  </span>
                </div>

                {/* Linha 2: Melhor resultado */}
                <div className="flex items-center justify-between gap-3 text-[14px] text-[#c4bfbd] leading-[19px]">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <ChartNoAxesColumnIncreasing
                      className="w-[28px] h-[28px] text-[#e5484d] shrink-0 stroke-[1.7]"
                    />
                    <div>
                      <span className="block text-white/90">Melhor resultado</span>
                      <span className="block text-xs text-[#8e898a]">(desafio geral)</span>
                    </div>
                  </div>
                  <span className="text-[15px] font-bold text-white font-mono shrink-0">
                    {challengeBest ? `${challengeBest.correct_answers} acertos` : '18 acertos'}
                  </span>
                </div>

                {/* Linha 3: Sua posição */}
                <div className="flex items-center justify-between gap-3 text-[14px] text-[#c4bfbd] leading-[19px]">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Trophy className="w-[28px] h-[28px] text-[#cfcac8] shrink-0 stroke-[1.6]" />
                    <div>
                      <span className="block text-white/90">Sua posição</span>
                      <span className="block text-xs text-[#8e898a]">(no geral)</span>
                    </div>
                  </div>
                  <span className="text-[15px] font-bold text-white font-mono self-start shrink-0">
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

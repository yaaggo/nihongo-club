import { redirect } from 'next/navigation';
import Link from 'next/link';

import { getCurrentUser } from '@/lib/auth/get-user';
import { getAllUserStats } from '@/lib/db';
import { STAGES, EXERCISES, STAGE_CHALLENGES } from '@/lib/content/data';
import { Navbar } from '@/components/ui/Navbar';
import { Avatar } from '@/components/ui/Avatar';
import {
  Clock,
  Flame,
  ArrowRight,
  BookOpen,
  Lock,
  Zap,
  Trophy,
} from 'lucide-react';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { exerciseBests, challengeBest } = await getAllUserStats(user.id);

  function formatTime(ms: number) {
    return `${(ms / 1000).toFixed(2)}s`;
  }

  const activeStage = STAGES[0]; // Hiragana
  const lockedStages = STAGES.slice(1);

  // Best time across individual speedruns
  const recordedTimes = Object.values(exerciseBests).map((b) => b.duration_ms);
  const bestSpeedrunMs = recordedTimes.length > 0 ? Math.min(...recordedTimes) : null;

  return (
    <div className="min-h-screen bg-[#101114] text-[#F1F1F1]">
      <Navbar user={user} />

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Welcome & Top Highlights */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 pb-8 border-b border-[#22252B]">
          <div className="flex items-center gap-4">
            <Avatar src={user.avatar_url} name={user.display_name} size="lg" />
            <div>
              <h1 className="text-xl font-bold text-[#F1F1F1] tracking-tight">
                Olá, {user.display_name}
              </h1>
              <p className="text-xs text-[#9297A1] mt-0.5">
                @{user.username} • Pronto para treinar velocidade e precisão?
              </p>
            </div>
          </div>

          {/* Quick Metrics Cards */}
          <div className="flex items-center gap-3">
            <div className="flex-1 sm:flex-initial bg-[#191B20] border border-[#2B2F38] rounded-xl px-4 py-3">
              <span className="text-[11px] font-medium text-[#9297A1] flex items-center gap-1.5 mb-1">
                <Zap className="w-3.5 h-3.5 text-[#A78BFA]" /> Melhor Tempo
              </span>
              <span className="text-base font-bold text-[#F1F1F1] font-mono">
                {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '—'}
              </span>
            </div>

            <div className="flex-1 sm:flex-initial bg-[#191B20] border border-[#2B2F38] rounded-xl px-4 py-3">
              <span className="text-[11px] font-medium text-[#9297A1] flex items-center gap-1.5 mb-1">
                <Flame className="w-3.5 h-3.5 text-[#A78BFA]" /> Desafio 3 Erros
              </span>
              <span className="text-base font-bold text-[#F1F1F1] font-mono">
                {challengeBest ? `${challengeBest.correct_answers} acertos` : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Section: Active Stage */}
        <div className="mb-12">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#F1F1F1] tracking-tight">
                Etapa Ativa
              </h2>
              <p className="text-xs text-[#9297A1]">
                Avance nos módulos e dispute os recordes de velocidade
              </p>
            </div>
            <Link
              href={`/stage/${activeStage.slug}`}
              className="text-xs font-medium text-[#A78BFA] hover:underline flex items-center gap-1"
            >
              Ver exercícios <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Stage Hero Card */}
          <div className="bg-[#191B20] border border-[#2B2F38] rounded-2xl p-6 sm:p-8 hover:border-[#A78BFA]/40 transition-colors">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#A78BFA]/10 border border-[#A78BFA]/20 text-[#A78BFA] text-xs font-medium mb-3">
                  Disponível • Módulo 1 Ativo
                </div>
                <h3 className="text-2xl font-bold text-[#F1F1F1] mb-2 tracking-tight">
                  {activeStage.title}
                </h3>
                <p className="text-sm text-[#9297A1] leading-relaxed mb-4">
                  {activeStage.description}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9297A1]">
                  <span className="px-2 py-1 rounded bg-[#101114] border border-[#22252B]">
                    5 Vogais (あ, い, う, え, お)
                  </span>
                  <span className="px-2 py-1 rounded bg-[#101114] border border-[#22252B]">
                    3 Exercícios Cronometrados
                  </span>
                  <span className="px-2 py-1 rounded bg-[#101114] border border-[#22252B]">
                    Desafio 3 Erros
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
                <Link
                  href={`/stage/${activeStage.slug}/learn/hiragana-vogais`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#101114] hover:bg-[#22252B] border border-[#2B2F38] text-sm font-medium text-[#F1F1F1] transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-[#A78BFA]" />
                  Modo Aprender
                </Link>

                <Link
                  href={`/stage/${activeStage.slug}`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#A78BFA] hover:bg-[#906ffa] text-sm font-semibold text-[#101114] transition-colors"
                >
                  Entrar na Etapa
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Section: Upcoming Planned Stages */}
        <div>
          <div className="mb-4">
            <h2 className="text-base font-semibold text-[#F1F1F1] tracking-tight">
              Próximas Etapas (Planejadas)
            </h2>
            <p className="text-xs text-[#9297A1]">
              A arquitetura já suporta expansão gradual conforme o grupo avança
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {lockedStages.map((stage) => (
              <div
                key={stage.id}
                className="bg-[#191B20]/50 border border-[#22252B] rounded-xl p-5 relative overflow-hidden select-none"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-mono text-[#9297A1]/60">
                    Etapa {stage.order_index}
                  </span>
                  <div className="p-1.5 rounded-md bg-[#101114] text-[#9297A1]/60 border border-[#22252B]">
                    <Lock className="w-3.5 h-3.5" />
                  </div>
                </div>

                <h4 className="text-sm font-medium text-[#F1F1F1]/70 mb-1">
                  {stage.title.split('—')[1] || stage.title}
                </h4>
                <p className="text-xs text-[#9297A1]/50 line-clamp-2">
                  {stage.description}
                </p>

                <div className="mt-4 pt-3 border-t border-[#22252B]/60 text-[11px] text-[#9297A1]/50 flex items-center justify-between">
                  <span>Bloqueado</span>
                  <span>v1.x</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

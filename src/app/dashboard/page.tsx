import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getAllUserStats } from '@/lib/db';
import { STAGES } from '@/lib/content/data';
import { Navbar } from '@/components/ui/Navbar';
import { Avatar } from '@/components/ui/Avatar';
import {
  Clock,
  Flame,
  ArrowRight,
  BookOpen,
  Lock,
  Zap,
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
    <div className="min-h-screen bg-[#0B0C0F] text-[#F1F0ED]">
      <Navbar user={user} />

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Japanese Greeting & Welcome Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 pb-8 border-b border-[#292D35]">
          <div className="flex items-center gap-4">
            <Avatar src={user.avatar_url} name={user.display_name} size="lg" />
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-serif text-xs text-[#B8323C] tracking-widest uppercase">
                  おかえりなさい
                </span>
                <span className="text-[10px] text-[#A1A3AA]">• Bem-vindo de volta</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#F1F0ED] tracking-tight">
                {user.display_name}
              </h1>
              <p className="text-xs text-[#A1A3AA] mt-0.5">
                @{user.username} • Disciplina e foco no caminho do aprendizado
              </p>
            </div>
          </div>

          {/* Quick Metrics Cards (Speedrun & 3 Strikes) */}
          <div className="flex items-center gap-3">
            <div className="flex-1 sm:flex-initial bg-[#171A20] border border-[#292D35] rounded-xl px-4 py-3 min-w-[140px]">
              <span className="text-[11px] font-medium text-[#A1A3AA] flex items-center gap-1.5 mb-1">
                <Zap className="w-3.5 h-3.5 text-[#B8323C]" /> Melhor Tempo
              </span>
              <span className="text-base font-bold text-[#F1F0ED] font-mono">
                {bestSpeedrunMs ? formatTime(bestSpeedrunMs) : '—'}
              </span>
            </div>

            <div className="flex-1 sm:flex-initial bg-[#171A20] border border-[#292D35] rounded-xl px-4 py-3 min-w-[140px]">
              <span className="text-[11px] font-medium text-[#A1A3AA] flex items-center gap-1.5 mb-1">
                <Flame className="w-3.5 h-3.5 text-[#B8323C]" /> Desafio 3 Erros
              </span>
              <span className="text-base font-bold text-[#F1F0ED] font-mono">
                {challengeBest ? `${challengeBest.correct_answers} acertos` : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Section: Continuar Aprendendo / Etapa Ativa */}
        <div className="mb-12">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <span className="font-serif text-[11px] text-[#B8323C] tracking-widest">
                  現在の課題
                </span>
                <span className="text-[11px] text-[#A1A3AA]">• Etapa Ativa</span>
              </div>
              <h2 className="text-base font-semibold text-[#F1F0ED] tracking-tight">
                Continuar Aprendendo
              </h2>
            </div>
            <Link
              href={`/stage/${activeStage.slug}`}
              className="text-xs font-medium text-[#B8323C] hover:text-[#D15A61] flex items-center gap-1 transition-colors"
            >
              Ver atividades <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Active Stage Hero Card with Japanese atmospheric elegance */}
          <div className="bg-[#171A20] border border-[#292D35] rounded-2xl p-6 sm:p-8 hover:border-[#B8323C]/50 transition-all shadow-md relative overflow-hidden group">
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#B8323C]/10 border border-[#B8323C]/30 text-[#D15A61] text-xs font-medium mb-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B8323C]" />
                  Módulo 1 Disponível • Vogais
                </div>

                <h3 className="text-2xl font-bold text-[#F1F0ED] mb-2 tracking-tight">
                  {activeStage.title}
                </h3>
                <p className="text-sm text-[#A1A3AA] leading-relaxed mb-5">
                  {activeStage.description}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A3AA]">
                  <span className="px-2.5 py-1 rounded-lg bg-[#0B0C0F] border border-[#292D35]">
                    5 Vogais (あ, い, う, え, お)
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#0B0C0F] border border-[#292D35]">
                    3 Speedruns Cronometrados
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#0B0C0F] border border-[#292D35]">
                    Desafio de Sobrevivência (3 Erros)
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
                <Link
                  href={`/stage/${activeStage.slug}/learn/hiragana-vogais`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B0C0F] hover:bg-[#1E222A] border border-[#292D35] text-sm font-medium text-[#F1F0ED] transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-[#B8323C]" />
                  Modo Aprender
                </Link>

                <Link
                  href={`/stage/${activeStage.slug}`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#B8323C] hover:bg-[#D15A61] active:bg-[#81242D] text-sm font-semibold text-[#F1F0ED] transition-all shadow-md"
                >
                  Entrar na Etapa
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Section: Próximas Etapas (Planejadas) */}
        <div>
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="font-serif text-[11px] text-[#A1A3AA] tracking-widest">
                ロードマップ
              </span>
              <span className="text-[11px] text-[#666A73]">• Conteúdo Futuro</span>
            </div>
            <h2 className="text-base font-semibold text-[#F1F0ED] tracking-tight">
              Próximas Etapas
            </h2>
            <p className="text-xs text-[#A1A3AA] mt-0.5">
              Estrutura educacional planejada para expansão contínua
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {lockedStages.map((stage) => (
              <div
                key={stage.id}
                className="bg-[#111318]/70 border border-[#292D35] rounded-xl p-5 relative overflow-hidden select-none hover:border-[#292D35]/80 transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-mono text-[#666A73]">
                    Etapa {stage.order_index}
                  </span>
                  <div className="p-1.5 rounded-md bg-[#0B0C0F] text-[#666A73] border border-[#292D35]">
                    <Lock className="w-3.5 h-3.5" />
                  </div>
                </div>

                <h4 className="text-sm font-medium text-[#F1F0ED]/75 mb-1">
                  {stage.title.split('—')[1] || stage.title}
                </h4>
                <p className="text-xs text-[#666A73] line-clamp-2 leading-relaxed">
                  {stage.description}
                </p>

                <div className="mt-4 pt-3 border-t border-[#292D35]/50 text-[11px] text-[#666A73] flex items-center justify-between">
                  <span>Bloqueado</span>
                  <span className="font-serif">未開放</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

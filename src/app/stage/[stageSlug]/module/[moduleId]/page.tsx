import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { Lock, ChevronLeft } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth/get-user';
import { STAGES, MODULES, CHARACTERS } from '@/lib/content/data';
import { getAllUserStats } from '@/lib/db';
import { getCompletedSteps } from '@/lib/journey/service';
import { JOURNEY_STEPS, computeStepStates } from '@/lib/journey/steps';
import { Navbar } from '@/components/ui/Navbar';
import { Petals } from '@/components/ui/Petals';
import { JourneyMap, JourneyNode } from '@/components/journey/JourneyMap';

function stepHref(stageSlug: string, moduleId: string, step: (typeof JOURNEY_STEPS)[number]) {
  if (step.exerciseId) return `/stage/${stageSlug}/exercise/${step.exerciseId}`;
  if (step.key === 'writing') return `/stage/${stageSlug}/module/${moduleId}/write`;
  return `/stage/${stageSlug}/learn/${moduleId}`;
}

function formatTime(ms: number) {
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  return `${Math.floor(totalSec / 60)}m ${Math.floor(totalSec % 60)}s`;
}

export default async function ModuleJourneyPage({
  params,
}: {
  params: Promise<{ stageSlug: string; moduleId: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const { stageSlug, moduleId } = await params;
  const stage = STAGES.find((s) => s.slug === stageSlug);
  const moduleItem = MODULES.find((m) => m.id === moduleId && m.is_available);
  if (!stage || !moduleItem || moduleItem.stage_id !== stage.id) notFound();

  const [done, { exerciseBests }] = await Promise.all([
    getCompletedSteps(user.id, moduleItem.id),
    getAllUserStats(user.id),
  ]);
  const states = computeStepStates(done);
  const nodes: JourneyNode[] = JOURNEY_STEPS.map((step) => ({
    ...step,
    state: states[step.key],
    href: stepHref(stage.slug, moduleItem.id, step),
  }));

  const completedCount = nodes.filter((n) => n.state === 'completed').length;
  const characters = CHARACTERS.filter((c) => c.module_id === moduleItem.id).sort((a, b) => a.order_index - b.order_index);
  const title = moduleItem.title.replace(/^Módulo \d+:\s*/, '').replace(/\s*\(.*\)$/, '');
  const times = Object.values(exerciseBests).map((b) => b.duration_ms);
  const bestTime = times.length > 0 ? formatTime(Math.min(...times)) : '—';

  return (
    <div className="relative min-h-screen lg:h-screen lg:overflow-y-auto bg-[#07070a] text-[#f2f0ee] font-sans flex flex-col">
      <div
        className="fixed inset-0 bg-no-repeat z-0 pointer-events-none animate-fade"
        style={{ backgroundImage: `url('/images/japanese-night-bg.webp')`, backgroundSize: 'cover', backgroundPosition: 'center' }}
      />
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(5,5,7,.88) 0%, rgba(5,5,7,.55) 30%, rgba(5,5,7,.1) 60%, rgba(5,5,7,.05) 100%), linear-gradient(180deg, rgba(5,5,7,.5) 0%, rgba(5,5,7,0) 25%, rgba(5,5,7,.25) 100%)',
        }}
      />
      <div
        className="fixed right-[5%] sm:right-[12%] top-[-30px] w-[520px] h-[460px] pointer-events-none z-0 animate-moon"
        style={{ background: 'radial-gradient(circle at 50% 45%, rgba(190,40,45,.22), transparent 65%)' }}
      />
      <Petals />
      <Navbar user={user} />

      <main className="relative z-10 flex-1 min-h-0 w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-6 grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6 lg:gap-10 items-start overflow-y-auto lg:overflow-visible">
        {/* Cartão do módulo */}
        <aside className="w-full rounded-[22px] border border-white/[0.06] bg-gradient-to-b from-[rgba(14,13,15,.78)] to-[rgba(8,8,10,.86)] backdrop-blur-[16px] shadow-[0_20px_60px_rgba(0,0,0,.55),inset_0_1px_0_rgba(255,255,255,.05)] p-5 relative overflow-hidden animate-up">
          <Link href={`/stage/${stage.slug}`} className="flex items-center gap-2 text-[14px] text-[#c4bfbd] hover:text-white transition-colors">
            <ChevronLeft className="w-4 h-4" strokeWidth={2.2} />
            Voltar aos módulos
          </Link>

          <div className="mt-6 flex items-center gap-1.5 text-[13px]">
            <span className="px-[7px] py-[3px] bg-[#6b1d21] rounded font-medium">Etapa {stage.order_index}</span>
            <span className="text-[#b5b0ae]">{stage.title.split('—')[1]?.trim()}</span>
          </div>

          <div className="mt-5 flex items-center gap-4">
            <div className="w-[72px] h-[72px] shrink-0 rounded-2xl bg-gradient-to-br from-[#4a2226] to-[#242126] shadow-[inset_0_1px_0_rgba(255,255,255,.1),0_0_30px_rgba(200,40,45,.3)] flex items-center justify-center text-[42px] font-serif-jp">
              {characters[0]?.japanese_character}
            </div>
            <div className="min-w-0">
              <h1 className="text-[26px] font-bold leading-tight">{title}</h1>
              <p className="text-[14px] text-[#b5b0ae] mt-1">Módulo {moduleItem.order_index} de {MODULES.length}</p>
            </div>
          </div>

          <p className="mt-5 text-[14px] leading-[21px] text-[#d0cbc9]">Aprenda as cinco vogais do Hiragana e pratique em 6 etapas.</p>

          <div className="mt-6 flex gap-2 flex-wrap">
            {characters.map((c) => (
              <div key={c.id} className="w-11 h-11 rounded-[10px] bg-white/[0.07] border border-white/[0.08] flex items-center justify-center text-xl font-serif-jp">
                {c.japanese_character}
              </div>
            ))}
          </div>

          <div className="h-px bg-white/[0.08] my-6" />
          <dl className="space-y-4 text-[14px] text-[#c4bfbd]">
            <div className="flex justify-between"><dt>Etapas concluídas</dt><dd className="font-bold text-white">{completedCount} / 6</dd></div>
            <div className="flex justify-between"><dt>Tempo estimado</dt><dd className="font-bold text-white">20 min</dd></div>
            <div className="flex justify-between"><dt>Melhor tempo</dt><dd className="font-bold text-white">{bestTime}</dd></div>
          </dl>
        </aside>

        {/* Seu caminho */}
        <section className="min-w-0">
          <h2 className="text-[24px] font-semibold animate-up">Seu caminho</h2>
          <p className="mt-1.5 text-[14px] text-[#c4bfbd] animate-up">Complete cada etapa em ordem para desbloquear a próxima.</p>

          <div className="mt-6">
            <JourneyMap nodes={nodes} />
          </div>

          {/* Legenda */}
          <div className="hidden lg:flex fixed right-[6%] bottom-[5%] z-10 items-center gap-2.5 text-[13px] text-[#b5b0ae]">
            <Lock className="w-[18px] h-[18px] text-[#8e898a]" strokeWidth={1.6} />
            Bloqueado
          </div>
        </section>
      </main>
    </div>
  );
}

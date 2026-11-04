import Link from 'next/link';
import { Timer } from 'lucide-react';
import type { Exercise, Module } from '@/types';
import { learningTitle } from '@/lib/content/presentation';
import { moduleRankingHref } from '@/lib/leaderboard/module';

interface Props {
  modules: Module[];
  exercises: Exercise[];
  bests: Record<string, { duration_ms: number }>;
  stageSlug: string;
}

export function PersonalRecords({ modules, exercises, bests, stageSlug }: Props) {
  const records = exercises.flatMap((exercise) => {
    const moduleItem = modules.find((m) => m.id === exercise.module_id && m.is_available);
    const best = bests[exercise.id];
    return moduleItem && exercise.is_available && best ? [{ exercise, moduleItem, best }] : [];
  });
  return <div>
    <h3 className="text-[15px] font-semibold text-white mb-3">Seus recordes</h3>
    {records.length === 0 ? <p className="text-sm leading-relaxed text-[#a09b9b]">Complete uma atividade sem erros para registrar seu primeiro tempo.</p> :
      <div className="space-y-3">{records.map(({ exercise, moduleItem, best }) =>
        <Link key={exercise.id} href={moduleRankingHref(stageSlug, moduleItem.id, exercise.id)} className="flex items-center gap-3 rounded-lg p-2 -mx-2 hover:bg-white/5 transition-colors">
          <Timer size={18} className="text-[#e5484d] shrink-0"/>
          <div className="min-w-0 flex-1"><p className="text-xs text-white/90">{learningTitle(exercise.title)}</p><p className="text-[11px] text-[#8e898a]">{moduleItem.title}</p></div>
          <span className="text-sm font-mono text-white shrink-0">{(best.duration_ms / 1000).toFixed(2)}s</span>
        </Link>
      )}</div>}
  </div>;
}

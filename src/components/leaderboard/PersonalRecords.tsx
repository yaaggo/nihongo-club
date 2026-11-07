import Link from 'next/link';
import { Crown } from 'lucide-react';
import type { Exercise, Module, Character } from '@/types';
import { rankingExerciseTitle } from '@/lib/leaderboard/exercise-title';
import { moduleRankingHref } from '@/lib/leaderboard/module';
import './PersonalRecords.css';

interface Props {
  modules: Module[];
  exercises: Exercise[];
  characters?: Character[];
  bests: Record<string, { duration_ms: number; is_top_1?: boolean; rank_position?: number }>;
  stageSlug: string;
  top1Only?: boolean;
}

const DEFAULT_MODULE_SYMBOLS: Record<string, string> = {
  'hiragana-vogais': 'あ',
  'hiragana-linha-k': 'か',
  'hiragana-linha-s': 'さ',
  'hiragana-linha-t': 'た',
  'hiragana-linha-n': 'な',
  'hiragana-linha-h': 'は',
  'hiragana-linha-m': 'ま',
  'hiragana-linha-y': 'や',
  'hiragana-linha-r': 'ら',
  'hiragana-linha-w': 'わ',
};

export function getModuleSymbol(moduleId: string, characters?: Character[]): string {
  if (characters && characters.length > 0) {
    const char = characters.find((c) => c.module_id === moduleId);
    if (char?.japanese_character) return char.japanese_character;
  }
  return DEFAULT_MODULE_SYMBOLS[moduleId] || '字';
}

export function PersonalRecords({
  modules,
  exercises,
  characters,
  bests,
  stageSlug,
  top1Only = true,
}: Props) {
  const records = exercises.flatMap((exercise) => {
    const moduleItem = modules.find((m) => m.id === exercise.module_id && m.is_available);
    const best = bests[exercise.id];
    if (!moduleItem || !exercise.is_available || !best) return [];
    if (top1Only && !best.is_top_1) return [];
    return [{ exercise, moduleItem, best }];
  });

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-[14px] font-semibold text-white tracking-tight flex items-center gap-1.5">
          <span>{top1Only ? 'Recordes Top 1' : 'Seus recordes'}</span>
          {top1Only && <Crown size={14} className="text-[#f87171] shrink-0" aria-hidden="true" />}
        </h3>
        {records.length > 0 && (
          <span className="text-[11px] font-mono font-medium text-[#c4bfbd] bg-white/[0.06] border border-white/[0.08] px-2 py-0.5 rounded-full">
            {records.length} {records.length === 1 ? 'recorde' : 'recordes'}
          </span>
        )}
      </div>

      {records.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-3 text-center">
          <p className="text-xs text-[#a09b9b] leading-relaxed">
            {top1Only
              ? 'Conquiste o 1º lugar nas tabelas para cravar seu recorde aqui.'
              : 'Complete uma atividade sem erros para registrar seu primeiro tempo.'}
          </p>
        </div>
      ) : (
        <div className="max-h-[168px] overflow-y-auto pr-1 space-y-2 records-scroll">
          {records.map(({ exercise, moduleItem, best }) => {
            const moduleSymbol = getModuleSymbol(moduleItem.id, characters);
            return (
              <Link
                key={exercise.id}
                href={moduleRankingHref(stageSlug, moduleItem.id, exercise.id)}
                className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.05] hover:border-[#d64045]/40 transition-all group"
                title={`Ver tabela de classificação: ${rankingExerciseTitle(exercise, moduleItem.id)}`}
              >
                <div
                  className="w-7 h-7 rounded-lg bg-[#d64045]/15 border border-[#d64045]/30 flex items-center justify-center shrink-0 group-hover:bg-[#d64045]/25 transition-colors"
                  aria-label={`Caractere do módulo: ${moduleSymbol}`}
                >
                  <span className="font-serif-jp text-[13px] font-bold text-[#ff8a8e] select-none leading-none">
                    {moduleSymbol}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-white/95 truncate leading-tight group-hover:text-white transition-colors">
                    {rankingExerciseTitle(exercise, moduleItem.id)}
                  </p>
                  <p className="text-[11px] text-[#8e898a] truncate leading-tight mt-0.5">
                    {moduleItem.title}
                  </p>
                </div>
                <div className="flex flex-col items-end shrink-0 pl-1">
                  <span className="text-xs font-mono font-bold text-white tracking-tight">
                    {(best.duration_ms / 1000).toFixed(2)}s
                  </span>
                  {best.is_top_1 ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#d64045]/15 border border-[#d64045]/30 text-[9px] font-semibold text-[#ff8a8e] uppercase tracking-wider">
                      <Crown size={10} className="text-[#ff8a8e] shrink-0" aria-hidden="true" />
                      <span>Top 1</span>
                    </span>
                  ) : (
                    <span className="text-[10px] text-[#8e898a]">
                      Recorde
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

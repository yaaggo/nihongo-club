import { DIFFICULTY_LEVELS, type DifficultyLevel } from '@/lib/exercises/difficulty';

export function DifficultyBadge({ level }: { level?: DifficultyLevel }) {
  if (!level) return null;
  return <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-[#b5b0ae]" aria-label={`Dificuldade ${level}: ${DIFFICULTY_LEVELS[level].title}`}><span className="text-[#e17680]">Nível {level}</span>{DIFFICULTY_LEVELS[level].title}</span>;
}

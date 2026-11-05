import { DIFFICULTY_LEVELS, type DifficultyLevel, type QuestionKind } from '@/lib/exercises/difficulty';

export function DifficultyBadge({ level, kind }: { level?: DifficultyLevel; kind?: QuestionKind }) {
  if (!level) return null;
  const title = kind === 'char-connections' || kind === 'word-connections' ? 'Difícil' : DIFFICULTY_LEVELS[level].title;
  return <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-[#b5b0ae]" aria-label={`Dificuldade ${level}: ${title}`}><span className="text-[#e17680]">Nível {level}</span>{title}</span>;
}

import type { ClientQuestion } from '@/lib/exercises/generator';
import { splitInstruction } from './question-meta';

/** O que fazer na questão: texto pequeno e discreto, com a ação em vermelho. */
export function QuestionInstruction({ question }: { question: ClientQuestion }) {
  if (!question.promptSubtext) return null;
  const [before, strong, after] = splitInstruction(question.promptSubtext, question.kind);
  return <h2 className="question-instruction text-center font-sans text-[19px] sm:text-[23px] leading-snug text-[#D1D5DB] font-medium">
    {before}<strong className="question-instruction-action font-bold text-[#F87171]">{strong}</strong>{after}
  </h2>;
}

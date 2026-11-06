import type { ClientQuestion } from '@/lib/exercises/generator';
import { splitInstruction } from './question-meta';

/** O que fazer na questão: texto maior, com a ação em negrito vermelho. */
export function QuestionInstruction({ question }: { question: ClientQuestion }) {
  if (!question.promptSubtext) return null;
  const [before, strong, after] = splitInstruction(question.promptSubtext, question.kind);
  return <h2 className="question-instruction text-center font-sans text-[18px] sm:text-[22px] leading-snug text-[#E5E7EB] font-medium">
    {before}<strong className="question-instruction-action font-bold text-[#EF4444]">{strong}</strong>{after}
  </h2>;
}

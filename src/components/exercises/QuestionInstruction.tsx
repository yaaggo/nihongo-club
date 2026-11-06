import { Headphones, Keyboard, Link2, MousePointerClick, Puzzle } from 'lucide-react';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { splitInstruction, taskIconFor, type TaskIcon } from './question-meta';

const ICONS: Record<TaskIcon, typeof Keyboard> = { choice: MousePointerClick, type: Keyboard, tiles: Puzzle, audio: Headphones, connections: Link2 };
const LABELS: Record<TaskIcon, string> = { choice: 'Escolha uma alternativa', type: 'Digite a resposta', tiles: 'Monte com as peças', audio: 'Ouça o som', connections: 'Ligue os pares' };

/** Ícone do tipo de tarefa, no canto superior direito do cartão (oposto ao selo de conversão). */
export function TaskIconBadge({ question, inline = false }: { question: ClientQuestion; inline?: boolean }) {
  const icon = taskIconFor(question.kind, question.format);
  const Icon = ICONS[icon];
  return <span className={`task-icon-badge ${inline ? 'ml-auto shrink-0' : 'absolute top-3 right-3 z-20'} grid place-items-center w-10 h-10 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/45 text-[#EF4444]`}
    data-task={icon} role="img" aria-label={LABELS[icon]} title={LABELS[icon]}>
    <Icon className="w-[22px] h-[22px]" strokeWidth={2.2} aria-hidden />
  </span>;
}

/** O que fazer na questão: texto maior, com a ação em negrito vermelho. */
export function QuestionInstruction({ question }: { question: ClientQuestion }) {
  if (!question.promptSubtext) return null;
  const [before, strong, after] = splitInstruction(question.promptSubtext, question.kind);
  return <h2 className="question-instruction text-center font-sans text-[18px] sm:text-[22px] leading-snug text-[#E5E7EB] font-medium" data-task={taskIconFor(question.kind, question.format)}>
    {before}<strong className="question-instruction-action font-bold text-[#EF4444]">{strong}</strong>{after}
  </h2>;
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, RefreshCw, Shuffle, XCircle } from 'lucide-react';
import type { Module, Stage } from '@/types';
import type { ClientQuestion } from '@/lib/exercises/generator';
import type { QuestionKind } from '@/lib/exercises/difficulty';
import { DIFFICULTY_LEVELS, QUESTION_DIFFICULTY } from '@/lib/exercises/difficulty';
import { isClientAnswerCorrect } from '@/lib/exercises/answers';
import { KIND_CATALOG, groupedKinds } from '@/lib/exercises/kind-catalog';
import { QuestionStage } from '@/components/exercises/QuestionStage';
import { usesBoardLayout } from '@/components/exercises/question-meta';

interface Generated {
  question: ClientQuestion;
  kind: QuestionKind;
  difficulty: 1 | 2 | 3 | 4;
  answer: string;
  module: { id: string; title: string; stage: string };
}
type Verdict = { correct: boolean; value: string } | null;

const RANDOM = 'random';

/**
 * Laboratório de exercícios: escolha um tipo e veja uma instância real e aleatória dele, renderizada exatamente
 * como o aluno a vê (mesmo componente `QuestionStage`), com conteúdo sorteado de qualquer assunto do app.
 */
export function QuestionSandboxView({ modules = [], stages = [] }: { modules?: Module[]; stages?: Stage[] }) {
  const groups = groupedKinds();
  const [kind, setKind] = useState<QuestionKind>(groups[0].kinds[0]);
  const [subject, setSubject] = useState<string>(RANDOM);
  const [data, setData] = useState<Generated | null>(null);
  const [serial, setSerial] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const request = useRef(0);

  async function generate(nextKind: QuestionKind, nextSubject: string) {
    const id = ++request.current;
    setLoading(true); setError(null); setVerdict(null); setShowAnswer(false);
    try {
      const response = await fetch('/api/admin/sandbox', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: nextKind, moduleId: nextSubject }) });
      const body = await response.json();
      if (id !== request.current) return; // uma escolha mais nova já está em andamento
      if (!response.ok) { setData(null); setError(body.error ?? 'Não foi possível gerar o exercício.'); return; }
      setData(body as Generated); setSerial(value => value + 1);
    } catch {
      if (id === request.current) { setData(null); setError('Não foi possível gerar o exercício.'); }
    } finally { if (id === request.current) setLoading(false); }
  }

  // Primeira instância ao abrir a aba; depois cada troca de tipo/assunto gera a sua (nos handlers).
  useEffect(() => { const timer = setTimeout(() => void generate(kind, subject), 0); return () => clearTimeout(timer); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const question = data?.question;
  const answered = verdict !== null;
  const orderedModules = [...modules].sort((a, b) =>
    (stages.find(s => s.id === a.stage_id)?.order_index ?? 0) - (stages.find(s => s.id === b.stage_id)?.order_index ?? 0) || a.order_index - b.order_index);

  function onAnswer(value: string) {
    if (!question) return;
    const correct = isClientAnswerCorrect(question.format, value, question.acceptedHashes, question.connections) === true;
    setVerdict({ correct, value });
  }

  return <div className="space-y-5" data-testid="exercise-lab">
    <header>
      <h2 className="text-xl font-semibold">Laboratório de exercícios</h2>
      <p className="mt-1 text-sm text-[#b0a9b4]">Escolha um tipo e veja uma instância real e aleatória dele, igual à que o aluno recebe. Cada vez que você troca o tipo ou o assunto, uma nova é gerada.</p>
    </header>

    <div className="grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] items-end">
      <label className="grid gap-1.5 text-xs text-[#a6a3aa]">Tipo de exercício
        <select aria-label="Tipo de exercício" value={kind} onChange={event => { const next = event.target.value as QuestionKind; setKind(next); void generate(next, subject); }}
          className="rounded-xl border border-white/12 bg-[#161419] px-3 py-2.5 text-sm text-white">
          {groups.map(group => <optgroup key={group.category} label={group.label}>
            {group.kinds.map(item => <option key={item} value={item}>{KIND_CATALOG[item].name}</option>)}
          </optgroup>)}
        </select>
      </label>
      <label className="grid gap-1.5 text-xs text-[#a6a3aa]">Assunto
        <select aria-label="Assunto" value={subject} onChange={event => { setSubject(event.target.value); void generate(kind, event.target.value); }}
          className="rounded-xl border border-white/12 bg-[#161419] px-3 py-2.5 text-sm text-white">
          <option value={RANDOM}>Aleatório (todo o app)</option>
          {orderedModules.map(module => <option key={module.id} value={module.id}>
            {stages.find(s => s.id === module.stage_id)?.title ?? ''} — {module.title}{module.is_available ? '' : ' (em preparação)'}
          </option>)}
        </select>
      </label>
      <button type="button" onClick={() => void generate(kind, subject)} disabled={loading} className="admin-button justify-center">
        {subject === RANDOM ? <Shuffle size={15} aria-hidden /> : <RefreshCw size={15} aria-hidden />}Gerar outro
      </button>
    </div>

    <p className="text-xs text-[#9e98a3]">{KIND_CATALOG[kind].description}</p>

    <section aria-label="Pré-visualização" aria-busy={loading}
      className="rounded-3xl border border-white/10 bg-black/25 px-3 py-6 sm:px-6 min-h-[420px]">
      {error && <p role="alert" className="mx-auto max-w-md rounded-2xl border border-[#ba50654d] bg-[#7c2f4333] p-4 text-sm text-[#f1b2bf]">{error}</p>}
      {!error && !question && <p role="status" className="py-24 text-center text-sm text-[#a6a3aa]">Gerando exercício…</p>}
      {question && <div className={`w-full ${usesBoardLayout(question) ? 'connections-runner max-w-[940px]' : 'max-w-[660px]'} mx-auto flex flex-col items-center ${loading ? 'opacity-60' : ''}`}>
        <QuestionStage key={serial} question={question} srTitle={KIND_CATALOG[data!.kind].name} fitViewport={false}
          onAnswer={onAnswer} onIncorrectAttempt={() => undefined}
          disabled={answered && question.format !== 'connections'}
          highlight={verdict && question.format !== 'connections' ? { value: verdict.value, isCorrect: verdict.correct } : null} />
      </div>}
    </section>

    {data && <footer className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] items-start rounded-2xl border border-white/10 bg-[#161419]/75 p-4 text-sm">
      <div className="space-y-1.5">
        <p><span className="text-[#a6a3aa]">Assunto sorteado: </span><strong>{data.module.stage ? `${data.module.stage} — ` : ''}{data.module.title}</strong></p>
        <p><span className="text-[#a6a3aa]">Dificuldade: </span><strong>{DIFFICULTY_LEVELS[QUESTION_DIFFICULTY[data.kind]].title}</strong> <span className="text-[#8e898a]">(nível {QUESTION_DIFFICULTY[data.kind]})</span></p>
        {verdict && <p role="status" className={`flex items-center gap-2 font-medium ${verdict.correct ? 'text-[#6fcf94]' : 'text-[#ff8a8e]'}`}>
          {verdict.correct ? <CheckCircle2 size={16} aria-hidden /> : <XCircle size={16} aria-hidden />}{verdict.correct ? 'Resposta correta' : 'Resposta incorreta'}
        </p>}
        {showAnswer && <p><span className="text-[#a6a3aa]">Resposta: </span><strong lang="ja" className="break-words">{data.answer}</strong></p>}
      </div>
      <button type="button" onClick={() => setShowAnswer(value => !value)} className="admin-button justify-center">
        {showAnswer ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}{showAnswer ? 'Ocultar resposta' : 'Ver resposta'}
      </button>
    </footer>}
  </div>;
}

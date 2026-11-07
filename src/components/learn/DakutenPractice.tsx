'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { FocusCounter, FocusScreen } from '@/components/ui/FocusScreen';
import { playSfx } from '@/lib/audio/sfx';
import { dakutenGroup, type DakutenGroupId } from '@/lib/journey/dakuten';
import './DakutenPractice.css';

export function DakutenPractice({ groupId, backHref, onComplete }: { groupId: DakutenGroupId; backHref: string; onComplete: (answers: string[]) => Promise<void> }) {
  const group = dakutenGroup(groupId)!;
  const bases = group.base.split(' '), answers = group.kana.split(' ');
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [completedAnswers, setCompletedAnswers] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const correct = selected === answers[index];
  async function advance() {
    if (!correct || busy) return;
    if (index < answers.length - 1) { setCompletedAnswers(value => [...value, selected!]); setIndex(value => value + 1); setSelected(null); return; }
    setBusy(true); setError('');
    try { await onComplete([...completedAnswers, selected!]); } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível salvar. Tente novamente.'); }
    finally { setBusy(false); }
  }
  return <FocusScreen backHref={backHref} backLabel="Voltar aos subtópicos" value={index + 1} max={answers.length} progressLabel="Progresso da prática" right={<FocusCounter current={index + 1} total={answers.length} />}>
  <section className="dakuten-practice" aria-labelledby="dakuten-practice-title">
    <header><p>PRÁTICA · {group.title.toUpperCase()}</p><h1 id="dakuten-practice-title">Transforme o som</h1><span>Escolha o hiragana que aparece ao adicionar {group.id === 'p' ? 'handakuten (゜)' : 'dakuten (゛)'}.</span></header>
    <div className="dakuten-practice-card"><div className="dakuten-practice-prompt"><span lang="ja">{bases[index]}</span><ArrowRight aria-hidden="true"/><span lang="ja">?</span></div>
      <div className="dakuten-practice-options" role="group" aria-label="Escolha o hiragana transformado">{answers.map(answer => <button key={answer} type="button" lang="ja" disabled={busy || correct} className={selected === answer ? correct ? 'is-correct' : 'is-wrong' : ''} onClick={() => { playSfx(answer === answers[index] ? 'correct' : 'wrong'); setSelected(answer); }}>{answer}</button>)}</div>
      {selected && <p className={`dakuten-practice-feedback ${correct ? 'is-correct' : ''}`} role="status">{correct ? <><Check size={16}/> Isso! {bases[index]} se transforma em {selected}.</> : <><X size={16}/> Tente outra opção.</>}</p>}
      {error && <p className="dakuten-practice-error" role="alert">{error}</p>}
      <div className="dakuten-practice-actions"><Link href={backHref}><ArrowLeft size={16}/> Subtópicos</Link><button type="button" disabled={!correct || busy} onClick={() => void advance()}>{busy ? 'Salvando…' : index === answers.length - 1 ? 'Concluir família' : 'Próxima'}<ArrowRight size={16}/></button></div>
    </div>
  </section></FocusScreen>;
}

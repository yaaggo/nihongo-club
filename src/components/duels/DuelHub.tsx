'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { Dumbbell, Keyboard, LockKeyhole, Search, Swords, Trophy } from 'lucide-react';
import { formatClock, readRecord, type PracticeRecord } from './typing/kana-typing';
import './DuelHub.css';

/** Modos de duelo. `practice`: dá para treinar sozinho (o de perguntas já tem os exercícios do site como treino). */
const MODES = [
  { id: 'quiz', kanji: '問', title: 'Perguntas e respostas', description: 'As mesmas cinco questões para os dois. Acerto rápido vira dano: quem zerar a vida do outro vence.', facts: ['5 questões por rodada', '1.000 de vida'], color: '#ef4444', practice: false },
  { id: 'typing', kanji: '登', title: 'KanaClimb', description: 'Corrida de digitação até o topo do Fuji: digite em romaji, vira hiragana. Quem chegar primeiro em mais checkpoints vence.', facts: ['5 fases', 'palavras e frases que os dois sabem'], color: '#5aa9ff', practice: true },
] as const;

export function DuelHub({ eligible }: { eligible: boolean }) {
  const [record, setRecord] = useState<PracticeRecord | null>(null);
  // o recorde fica no navegador: lido depois de montar
  useEffect(() => { const t = setTimeout(() => setRecord(readRecord()), 0); return () => clearTimeout(t); }, []);

  return <main className="duel-hub">
    <header className="duel-hub-heading">
      <p lang="ja">対戦<i aria-hidden="true" /></p>
      <h1>Duelos</h1>
      <p>Escolha como quer enfrentar seus amigos. Cada modo tem a sua fila: você só encontra quem procura o mesmo.</p>
    </header>

    {!eligible && <div className="duel-hub-locked" role="status"><LockKeyhole size={20} aria-hidden="true" /><div><strong>Arena bloqueada</strong><p>Conclua todas as atividades do primeiro módulo de Hiragana para duelar e treinar.</p></div><Link href="/dashboard" className="duel-hub-secondary">Voltar à jornada</Link></div>}

    <section aria-labelledby="duel-hub-modes">
      <div className="duel-hub-bar"><h2 id="duel-hub-modes"><Swords size={18} aria-hidden="true" />Modos de duelo<span>{MODES.length}</span></h2></div>
      <ul className="duel-hub-modes">
        {MODES.map((mode) => <li key={mode.id} className="duel-hub-mode" style={{ '--mode': mode.color } as CSSProperties}>
          <span className="duel-hub-kanji" lang="ja" aria-hidden="true">{mode.kanji}</span>
          <div className="duel-hub-mode-body">
            <h3>{mode.title}</h3>
            <p>{mode.description}</p>
            <div className="duel-hub-facts">{mode.facts.map((fact) => <span key={fact}>{fact}</span>)}</div>
          </div>
          {eligible ? <Link href={`/duels/buscar?modo=${mode.id}`} className="duel-hub-primary"><Search size={18} aria-hidden="true" />Buscar partida</Link>
            : <span className="duel-hub-primary is-disabled" aria-disabled="true"><LockKeyhole size={18} aria-hidden="true" />Bloqueado</span>}
        </li>)}
      </ul>
    </section>

    <section aria-labelledby="duel-hub-practice" className="duel-hub-section">
      <div className="duel-hub-bar"><h2 id="duel-hub-practice"><Dumbbell size={18} aria-hidden="true" />Treino</h2></div>
      <p className="duel-hub-hint">Treine sozinho os modos que dependem de ritmo, contra o seu próprio recorde.</p>
      <ul className="duel-hub-practice">
        {MODES.filter((mode) => mode.practice).map((mode) => <li key={mode.id} className="duel-hub-row" style={{ '--mode': mode.color } as CSSProperties}>
          <span className="duel-hub-row-icon" aria-hidden="true"><Keyboard size={26} /></span>
          <div className="duel-hub-row-info">
            <h3>{mode.title} · treino</h3>
            <small><Trophy size={14} aria-hidden="true" />{record ? `Seu recorde: ${formatClock(record.totalMs)} · ${record.kpm} kana/min` : 'Sem recorde ainda: a primeira subida completa vira o seu recorde.'}</small>
          </div>
          {eligible ? <Link href={`/duels/treino?modo=${mode.id}`} className="duel-hub-secondary"><Dumbbell size={18} aria-hidden="true" />Treinar</Link>
            : <span className="duel-hub-secondary is-disabled" aria-disabled="true">Bloqueado</span>}
        </li>)}
      </ul>
    </section>
  </main>;
}

'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, CircleHelp, Keyboard, Layers, LockKeyhole, MessageCircleQuestion, Play, Swords, Target, Timer, TrendingDown, Trophy, X } from 'lucide-react';
import { PageHeading } from '@/components/ui/PageHeading';
import { formatClock, readRecord, type PracticeRecord } from './typing/kana-typing';
import './DuelHub.css';

/** Ícone das duas cartas inclinadas do Karuta (o desenho do lucide não tem). */
function CardsIcon() {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true">
    <rect x="6" y="9" width="22" height="30" rx="4" transform="rotate(-12 17 24)" />
    <rect x="18" y="9" width="22" height="30" rx="4" transform="rotate(10 29 24)" />
  </svg>;
}

function RopeIcon() {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 21h13m16 0h13M3 27h13m16 0h13M7 21l3 6m3-6 3 6m16-6 3 6m3-6 3 6"/><path d="M19 18c-6 0-6 12 0 12 4 0 10-12 14-12 5 0 5 12 0 12-4 0-10-12-14-12Z"/><path d="m22 30-3 7m8-7 3 7"/></svg>;
}

type Mode = { id: 'quiz' | 'karuta' | 'typing' | 'tug'; title: string; ja: string; description: string; icon: React.ReactNode };
const MODES: Mode[] = [
  { id: 'quiz', title: 'Perguntas e respostas', ja: 'クイズ', description: 'As mesmas cinco questões para os dois. Acerto rápido vira dano: quem zerar a vida do outro vence.', icon: <MessageCircleQuestion strokeWidth={1.6} /> },
  { id: 'karuta', title: 'Karuta', ja: 'かるた', description: 'Ouça a palavra e seja o mais rápido para encontrar a carta correspondente. Errar congela por um segundo.', icon: <CardsIcon /> },
  { id: 'tug', title: 'Cabo de guerra', ja: '綱引き', description: 'Acerte para puxar a corda ao seu lado. Erros ajudam o adversário; alcance a marca para vencer.', icon: <RopeIcon /> },
  { id: 'typing', title: 'KanaClimb', ja: 'タイピング', description: 'Corrida de digitação até o topo do Fuji: digite o que aparece o mais rápido e com precisão.', icon: <Keyboard strokeWidth={1.6} /> },
];

export function DuelHub({ eligible, wins = 0, losses = 0 }: { eligible: boolean; wins?: number; losses?: number }) {
  const [record, setRecord] = useState<PracticeRecord | null>(null);
  const help = useRef<HTMLDialogElement>(null);
  // o recorde fica no navegador: lido depois de montar
  useEffect(() => { const t = setTimeout(() => setRecord(readRecord()), 0); return () => clearTimeout(t); }, []);

  return <main className="duel-hub">
    <PageHeading className="duel-hub-heading" icon={Swords} kicker="デュエル" title="Duelo" description="Desafie outros estudantes, dispute partidas e teste seus conhecimentos!">
      <dl className="duel-hub-stats" aria-label="Seu histórico de duelos">
        <div><Trophy aria-hidden="true" /><dt>Vitórias</dt><dd>{wins}</dd></div>
        <div><TrendingDown aria-hidden="true" /><dt>Derrotas</dt><dd>{losses}</dd></div>
      </dl>
    </PageHeading>

    {!eligible && <div className="duel-hub-locked" role="status"><LockKeyhole size={20} aria-hidden="true" /><div><strong>Arena bloqueada</strong><p>Conclua todas as atividades do primeiro módulo de Hiragana para duelar e treinar.</p></div><Link href="/dashboard" className="duel-hub-back">Voltar à jornada</Link></div>}

    <section aria-labelledby="duel-hub-modes">
      <div className="duel-hub-bar">
        <h2 id="duel-hub-modes"><Layers aria-hidden="true" />Modos de Duelo</h2>
        <button type="button" className="duel-hub-help" onClick={() => help.current?.showModal()}><CircleHelp aria-hidden="true" />Como funcionam?</button>
      </div>
      <ul className="duel-hub-modes">
        {MODES.map((mode) => {
          const body = <>
            <span className="duel-hub-icon" aria-hidden="true">{mode.icon}</span>
            <h3>{mode.title}<small lang="ja">{mode.ja}</small></h3>
            <p>{mode.description}</p>
            <span className="duel-hub-go" aria-hidden="true">{eligible ? <ChevronRight strokeWidth={2.6} /> : <LockKeyhole />}</span>
          </>;
          return <li key={mode.id} className="duel-hub-card" data-mode={mode.id} data-locked={eligible ? undefined : ''}>
            {eligible ? <Link href={`/duels/buscar?modo=${mode.id}`} aria-label={`${mode.title}: buscar partida`}>{body}</Link> : <div aria-disabled="true">{body}</div>}
          </li>;
        })}
      </ul>
    </section>

    <section aria-labelledby="duel-hub-practice" className="duel-hub-practice">
      <div className="duel-hub-practice-head">
        <Target aria-hidden="true" />
        <div><h2 id="duel-hub-practice">Treino de Duelo</h2><p>Pratique os modos de duelo sem pressão e melhore seu desempenho.</p></div>
      </div>
      <div className="duel-hub-row">
        <span className="duel-hub-row-icon" aria-hidden="true"><Keyboard strokeWidth={1.5} /></span>
        <div className="duel-hub-row-info">
          <h3>KanaClimb — Treino</h3>
          <p>Pratique sua velocidade e precisão na digitação de hiragana e palavras.</p>
        </div>
        <div className="duel-hub-record"><span>Recorde</span><strong><Timer aria-hidden="true" />{record ? `${record.kpm} kana/min` : 'Sem recorde'}</strong>{record && <small>{formatClock(record.totalMs)}</small>}</div>
        {eligible ? <Link href="/duels/treino?modo=typing" className="duel-hub-train"><Play fill="currentColor" aria-hidden="true" />Treinar</Link>
          : <span className="duel-hub-train is-disabled" aria-disabled="true"><LockKeyhole aria-hidden="true" />Bloqueado</span>}
      </div>
    </section>

    <dialog ref={help} className="duel-hub-dialog" aria-labelledby="duel-hub-help-title" onClick={(e) => { if (e.target === help.current) help.current?.close(); }}>
      <div className="duel-hub-dialog-head"><h2 id="duel-hub-help-title">Como funcionam os duelos?</h2><button type="button" aria-label="Fechar" onClick={() => help.current?.close()}><X size={20} aria-hidden="true" /></button></div>
      <p>Duelos são partidas 1 contra 1, em tempo real, contra outro estudante. Cada modo tem a sua fila: você só encontra quem procura o mesmo modo. Só entram palavras e conteúdos que os dois já concluíram, e os duelos não alteram os seus pontos de ranking.</p>
      <ul>
        <li><strong>Perguntas e respostas</strong> — as mesmas cinco questões para os dois. Acerto rápido vira dano; quem zerar a vida do outro (ou tiver mais vida ao fim dos 60 s) vence.</li>
        <li><strong>Karuta</strong> — dez cartas na mesa e uma voz lê uma delas. Quem clicar primeiro na carta certa leva; clique errado congela por 1 s. Empate vai para um jo-ken-pô.</li>
        <li><strong>KanaClimb</strong> — corrida de digitação até o topo do Fuji, em cinco fases. Digite em romaji e o hiragana aparece; quem vencer três fases primeiro chega ao topo.</li>
        <li><strong>Cabo de guerra</strong> — acertos puxam a corda, erros a empurram. Alcance sua marca ou termine os 90 segundos na frente.</li>
        <li><strong>Treino</strong> — pratique o KanaClimb sozinho, contra o seu próprio recorde.</li>
      </ul>
      <p className="duel-hub-dialog-note">Vitórias e derrotas aparecem no topo da página.</p>
    </dialog>
  </main>;
}

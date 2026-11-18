'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, ChevronRight, CircleHelp, Keyboard, LockKeyhole, MessageCircleQuestion, Swords, TrendingDown, Trophy, X } from 'lucide-react';
import { PageHeading } from '@/components/ui/PageHeading';
import './DuelHub.css';

/** Ícone das duas cartas inclinadas do Karuta (o desenho do lucide não tem). */
function CardsIcon() {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true">
    <rect x="6" y="9" width="22" height="30" rx="4" transform="rotate(-12 17 24)" />
    <rect x="18" y="9" width="22" height="30" rx="4" transform="rotate(10 29 24)" />
  </svg>;
}

/** Desenho em PNG usado como máscara: pinta com a cor do texto, como os ícones em SVG dos outros cards. */
function RopeIcon() {
  return <span className="duel-hub-mask-icon is-rope" aria-hidden="true" />;
}

type Mode = { id: 'quiz' | 'karuta' | 'tug'; title: string; ja: string; description: string; icon: React.ReactNode };
const MODES: Mode[] = [
  { id: 'quiz', title: 'Perguntas e respostas', ja: 'クイズ', description: 'As mesmas cinco questões para os dois. Acerto rápido vira dano: quem zerar a vida do outro vence.', icon: <MessageCircleQuestion strokeWidth={1.6} /> },
  { id: 'karuta', title: 'Karuta', ja: 'かるた', description: 'Ouça a palavra e seja o mais rápido para encontrar a carta correspondente. Errar congela por um segundo.', icon: <CardsIcon /> },
  { id: 'tug', title: 'Cabo de guerra', ja: '綱引き', description: 'Acerte para puxar a corda ao seu lado. Erros ajudam o adversário; alcance a marca para vencer.', icon: <RopeIcon /> },
];

function TypingCard({ eligible }: { eligible: boolean }) {
  const [training, setTraining] = useState(false);
  const title = training ? 'KanaType' : 'KanaClimb';
  const alternate = training ? 'KanaClimb' : 'KanaType';
  const toggle = () => setTraining((current) => !current);
  const titles = <span className="duel-hub-swap" aria-hidden="true"><span>KanaClimb</span><span>KanaType</span></span>;

  return (
    <li className="duel-hub-card" data-mode="typing" data-training={training || undefined} data-locked={eligible ? undefined : ''}>
      <div className="duel-hub-typing">
        <span className="duel-hub-icon" aria-hidden="true"><Keyboard strokeWidth={1.6} /></span>
        <h3>
          {eligible ? (
            <button className="duel-hub-switch-title" type="button" onClick={toggle} aria-label={`${title}: alternar para ${alternate}`}>
              {titles}
            </button>
          ) : 'KanaClimb'}
          <small lang="ja">タイピング</small>
        </h3>
        <p className="duel-hub-swap">
          <span aria-hidden={training}>Corrida de digitação até o topo do Fuji. Digite o mais rápido que puder com precisão.</span>
          <span aria-hidden={!training}>Treine sua velocidade e precisão com as palavras que você já aprendeu.</span>
        </p>
        <div className="duel-hub-typing-foot">
          {eligible ? (
            <button className="duel-hub-switch" type="button" onClick={toggle} aria-label={`Alternar para ${alternate}`}>
              <ArrowLeftRight aria-hidden="true" />
              <span className="duel-hub-swap" aria-hidden="true">
                <span><strong>KanaType</strong><small>Treino de digitação</small></span>
                <span><strong>KanaClimb</strong><small>Duelo de digitação</small></span>
              </span>
            </button>
          ) : (
            <span className="duel-hub-switch"><LockKeyhole aria-hidden="true" /><span><strong>KanaType</strong><small>Treino de digitação</small></span></span>
          )}
          {eligible ? (
            <Link className="duel-hub-typing-link" href={training ? '/duels/treino?modo=typing' : '/duels/buscar?modo=typing'}
              aria-label={training ? 'KanaType: abrir treino' : 'KanaClimb: buscar partida'}>
              <span className="duel-hub-go" aria-hidden="true"><ChevronRight strokeWidth={2.6} /></span>
            </Link>
          ) : (
            <span className="duel-hub-go" aria-hidden="true"><LockKeyhole /></span>
          )}
        </div>
      </div>
    </li>
  );
}

export function DuelHub({ eligible, teacher, wins = 0, losses = 0 }: { eligible: boolean; teacher?: boolean; wins?: number; losses?: number }) {
  const help = useRef<HTMLDialogElement>(null);

  return <main className="duel-hub">
    <PageHeading className="duel-hub-heading" icon={Swords} kicker="デュエル" title="Duelo" description={teacher ? 'Pratique com alunos usando os módulos que eles já concluíram.' : 'Desafie outros jogadores e teste seus conhecimentos.'}>
      {!teacher && <dl className="duel-hub-stats" aria-label="Seu histórico de duelos">
        <div><Trophy aria-hidden="true" /><dt>Vitórias</dt><dd>{wins}</dd></div>
        <div><TrendingDown aria-hidden="true" /><dt>Derrotas</dt><dd>{losses}</dd></div>
      </dl>}
    </PageHeading>

    {!eligible && <div className="duel-hub-locked" role="status"><LockKeyhole size={20} aria-hidden="true" /><div><strong>Arena bloqueada</strong><p>Conclua todas as atividades do primeiro módulo de Hiragana para duelar e treinar.</p></div><Link href="/dashboard" className="duel-hub-back">Voltar à jornada</Link></div>}

    <section className="duel-hub-selection" aria-label="Modos de duelo">
      <div className="duel-hub-bar">
        <button type="button" className="duel-hub-help" onClick={() => help.current?.showModal()}><CircleHelp aria-hidden="true" />Como funcionam?</button>
      </div>
      <ul className="duel-hub-modes">
        <TypingCard eligible={eligible} />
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

    <dialog ref={help} className="duel-hub-dialog" aria-labelledby="duel-hub-help-title" onClick={(e) => { if (e.target === help.current) help.current?.close(); }}>
      <div className="duel-hub-dialog-head"><h2 id="duel-hub-help-title">Como funcionam os duelos?</h2><button type="button" aria-label="Fechar" onClick={() => help.current?.close()}><X size={20} aria-hidden="true" /></button></div>
      <p>Duelos são partidas 1 contra 1, em tempo real, contra outro estudante. Cada modo tem a sua fila: você só encontra quem procura o mesmo modo. Só entram palavras e conteúdos que os dois já concluíram, e os duelos não alteram os seus pontos de ranking.</p>
      <ul>
        <li><strong>Perguntas e respostas</strong> — as mesmas cinco questões para os dois. Acerto rápido vira dano; quem zerar a vida do outro (ou tiver mais vida ao fim dos 60 s) vence.</li>
        <li><strong>Karuta</strong> — dez cartas na mesa e uma voz lê uma delas. Quem clicar primeiro na carta certa leva; clique errado congela por 1 s. Empate vai para um jo-ken-pô.</li>
        <li><strong>KanaClimb</strong> — corrida de digitação até o topo do Fuji, em cinco fases. Digite em romaji e o hiragana aparece; quem vencer três fases primeiro chega ao topo.</li>
        <li><strong>Cabo de guerra</strong> — acertos puxam a corda, erros a empurram. Alcance sua marca ou termine os 90 segundos na frente.</li>
        <li><strong>KanaType</strong> — treino individual de digitação com o seu vocabulário. Clique no título do card KanaClimb para alternar entre duelo e treino.</li>
      </ul>
      <p className="duel-hub-dialog-note">Vitórias e derrotas aparecem no topo da página.</p>
    </dialog>
  </main>;
}

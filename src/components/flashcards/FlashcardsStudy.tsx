'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Eye, RotateCcw, Shuffle, SkipForward, SquareStack, Volume2, X } from 'lucide-react';
import { BrandName } from '@/components/ui/BrandName';
import { romajiToKana } from '@/lib/exercises/romaji-input';
import type { FlashWord } from '@/lib/flashcards/deck';
import type { WordStat } from '@/lib/flashcards/srs';
import type { FlashModule } from '@/lib/flashcards/modules';
import { FlashMorph } from './FlashMorph';
import { ModeMenu, SettingsMenu } from './FlashControls';
import { useFlashKeys, useFlashRound, type FlashRound } from './useFlashRound';
import './FlashcardsStudy.css';

/** Moldura da tela: logo no topo, voltar + título serifado + Configurações, e o cartão com as flores. */
function Frame({ backHref, settings, children }: { backHref: string; settings?: React.ReactNode; children: React.ReactNode }) {
  return <main className="fcx">
    <header className="fcx-top">
      <Link href="/dashboard" className="fcx-logo" aria-label="NihongoClimb, ir para o início">
        <Image src="/images/logo-sun.png" alt="" width={44} height={38} priority className="fcx-logo-img"/>
        <BrandName className="fcx-logo-name"/>
      </Link>
    </header>
    <div className="fcx-wrap">
      <div className="fcx-head">
        <Link href={backHref} className="fcx-back" aria-label="Voltar para a jornada" title="Voltar para a jornada"><ArrowLeft size={22} aria-hidden="true"/></Link>
        <div className="fcx-title">
          <h1>Flashcards <span lang="ja">フラッシュカード</span></h1>
          <p>Revise as palavras que você já aprendeu de forma rápida e objetiva.</p>
        </div>
        {settings}
      </div>
      {children}
    </div>
  </main>;
}

/** Face da pergunta ou da resposta: hiragana em japonês, ou o significado em português. */
export function Face({ word, japanese }: { word: FlashWord; japanese: boolean }) {
  return japanese ? <span className="fc-kana" lang="ja">{word.kana}</span> : <span className="fc-pt">{word.meaning}</span>;
}

/** Linha fina embaixo da palavra, que aparece com a resposta: leitura e outros sentidos. */
export function RevealLine({ round }: { round: FlashRound }) {
  const word = round.card!.word;
  const jp = round.direction === 'jp-pt';
  const extra = jp && word.aliases.length ? ` · ${word.aliases.slice(0, 2).join(' · ')}` : '';
  return <p className="fc-reveal-line" data-on={round.revealed} aria-hidden={!round.revealed}>
    {jp ? <><span lang="ja">{word.kana}</span> · {word.romaji}{extra}</> : <>{word.romaji} · {word.meaning}</>}
  </p>;
}

/**
 * Flashcards de palavras (`/flashcards`): um laço de rodadas com todas as palavras já vistas (`useFlashRound`).
 * Escrevendo: digita e confirma; errou, mostra a resposta e espera. Modo de confiança (Configurações → Escrever a resposta):
 * espaço transforma a palavra na resposta e de volta, → acertei, ← não sei.
 */
export function FlashcardsStudy({ words, modules = [], initialStats, backHref, userId = 'local' }: { words: FlashWord[]; modules?: FlashModule[]; initialStats: Record<string, WordStat>; backHref: string; userId?: string }) {
  const round = useFlashRound({ words, modules, initialStats, userId });
  useFlashKeys(round);
  const { card, phase, queue, writing, revealed, direction, cards } = round;
  const settings = <SettingsMenu round={round}/>;
  const syncNotice = round.sync.pending > 0 && round.sync.error ? <p className="fc-sync" role="status">{round.sync.error}<button type="button" onClick={round.flush}>Tentar sincronizar</button></p> : null;

  if (round.total === 0 && words.length === 0) {
    return <Frame backHref={backHref}>
      <section className="fcx-card fc-empty"><SquareStack size={34} aria-hidden="true"/><h2>Seus flashcards ainda estão vazios</h2>
        <p>Eles usam as palavras dos módulos que você já viu: chegue à <strong>prática com ajuda</strong> do nível Palavras de algum módulo e volte aqui para treinar.</p>
        <Link className="fc-primary" href={backHref}>Voltar para a jornada</Link></section>
    </Frame>;
  }
  if (!queue) return <Frame backHref={backHref} settings={settings}><section className="fcx-card fc-loading" role="status">Preparando as cartas…</section></Frame>;

  if (phase === 'summary') {
    // No modo "os dois" a mesma palavra pode errar nas duas direções: a lista mostra cada uma uma vez.
    const missedWords = [...new Map(round.missed.map((word) => [word.id, word])).values()];
    const hit = cards ? Math.round(round.firstRight / cards * 100) : 0;
    return <Frame backHref={backHref} settings={settings}>
      <section className="fcx-card fc-summary" aria-labelledby="fc-summary-title">
        {syncNotice}
        <p className="fc-kicker">Rodada completa</p>
        <h2 id="fc-summary-title">{round.firstRight} de {cards} de primeira</h2>
        <p className="fc-sub">{hit}% de acerto na primeira tentativa. {missedWords.length ? 'Estas voltam com mais frequência:' : 'Nenhuma palavra errada. Sensacional!'}</p>
        {missedWords.length > 0 && <ul className="fc-missed">{missedWords.slice(0, 8).map((word) => <li key={word.id}><span lang="ja">{word.kana}</span><small>{word.meaning}</small></li>)}{missedWords.length > 8 && <li className="fc-more">+{missedWords.length - 8}</li>}</ul>}
        <button type="button" className="fc-primary" onClick={round.startRound}><RotateCcw size={18} aria-hidden="true"/>Próxima rodada</button>
        <p className="fc-hint">ou aperte Enter</p>
      </section>
    </Frame>;
  }

  const current = card!;
  const jp = direction === 'jp-pt';
  const answered = phase !== 'asking';
  const state = phase === 'right' ? 'right' : phase === 'wrong' ? 'wrong' : 'idle';
  const position = Math.min(answered ? round.firstTries : round.firstTries + 1, cards);
  return <Frame backHref={backHref} settings={settings}>
    <section className="fcx-card" data-state={state} data-direction={direction} aria-label="Flashcard">
      <div className="fcx-card-top">
        <ModeMenu mode={round.mode} onChange={round.changeMode}/>
        <span className="fc-chip fc-counter" aria-label={current.repeat ? 'Revendo uma que você errou' : `Palavra ${position} de ${cards}`}>{current.repeat ? 'Revendo' : <>{position} <span>/</span> {cards}</>}</span>
      </div>
      {syncNotice}
      <FlashMorph revealed={revealed} label={`Ouvir a palavra ${current.word.kana}`} onClick={round.speak}
        front={<Face word={current.word} japanese={jp}/>} back={<Face word={current.word} japanese={!jp}/>}/>
      <RevealLine round={round}/>

      {writing ? <form className="fc-form" data-state={state} onSubmit={(event) => { event.preventDefault(); round.submit(); }}>
        <input key={`${queue.length}-${round.pos}-${direction}`} className="fc-input" value={answered ? round.given : round.value} readOnly={answered}
          onChange={(event) => round.setValue(jp ? event.target.value : romajiToKana(event.target.value))} lang={jp ? undefined : 'ja'} data-kana={jp ? undefined : 'true'}
          placeholder={answered && !round.given ? 'Você pulou esta' : jp ? 'Digite a tradução...' : 'Digite em romaji...'} aria-label={jp ? 'Tradução em português' : 'Leitura em romaji'}
          maxLength={512} autoFocus autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"/>
        <div className="fc-actions">
          <button type="button" className="fc-square" aria-label="Embaralhar e recomeçar a rodada" title="Embaralhar e recomeçar a rodada" onClick={round.startRound}><Shuffle size={22} aria-hidden="true"/></button>
          <span className="fc-actions-gap"/>
          {phase === 'wrong' ? <button type="button" className="fc-confirm" onClick={round.advance}><ArrowRight size={20} aria-hidden="true"/>Continuar</button> : <>
            <button type="button" className="fc-ghost" disabled={answered} onClick={round.skip}><SkipForward size={20} aria-hidden="true"/>Pular</button>
            <button type="submit" className="fc-confirm" disabled={answered || round.value.trim() === ''}><Check size={20} aria-hidden="true"/>Confirmar</button>
          </>}
        </div>
      </form> : <div className="fc-form">
        <div className="fc-actions">
          <button type="button" className="fc-square" aria-label="Embaralhar e recomeçar a rodada" title="Embaralhar e recomeçar a rodada" onClick={round.startRound}><Shuffle size={22} aria-hidden="true"/></button>
          <span className="fc-actions-gap"/>
          {phase === 'wrong' ? <button type="button" className="fc-confirm" onClick={round.advance}><ArrowRight size={20} aria-hidden="true"/>Continuar</button>
            : revealed ? <>
              <button type="button" className="fc-ghost is-wrong" disabled={answered} onClick={() => round.grade(false)}><X size={20} aria-hidden="true"/>Errei</button>
              <button type="button" className="fc-confirm is-right" disabled={answered} onClick={() => round.grade(true)}><Check size={20} aria-hidden="true"/>Acertei</button>
            </> : <>
              <button type="button" className="fc-ghost" disabled={answered} onClick={() => round.grade(false)}><X size={20} aria-hidden="true"/>Não sei</button>
              <button type="button" className="fc-confirm" disabled={answered} onClick={round.reveal}><Eye size={20} aria-hidden="true"/>Revelar</button>
            </>}
        </div>
        <p className="fc-keys" aria-hidden="true"><span><kbd>←</kbd>não sei</span><span><kbd>Espaço</kbd>{revealed ? 'voltar' : 'revelar'}</span><span><kbd>→</kbd>acertei</span><span><kbd>↑</kbd>ouvir</span></p>
      </div>}

      {writing && phase === 'right' && <p className="fc-result is-right" role="status"><Check size={20} aria-hidden="true"/>Certo!</p>}
      {writing && phase === 'wrong' && <p className="fc-result is-wrong" role="alert"><X size={18} aria-hidden="true"/>Resposta certa: <strong>{jp ? current.word.meaning : current.word.kana}</strong>{round.given && <> · você escreveu <s>{round.given}</s></>}
        <button type="button" className="fc-speak-small" aria-label={`Ouvir a palavra ${current.word.kana}`} onClick={round.speak}><Volume2 size={16} aria-hidden="true"/></button></p>}
      <span className="sr-only" aria-live="polite">{phase === 'right' ? 'Certo.' : phase === 'wrong' ? `A resposta certa é ${jp ? current.word.meaning : current.word.kana}.` : revealed ? `Resposta: ${jp ? current.word.meaning : current.word.kana}.` : ''}</span>
    </section>
  </Frame>;
}

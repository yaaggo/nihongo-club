'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeftRight, Check, Eraser, Link2, X } from 'lucide-react';
import { hashAnswer } from '@/lib/exercises/answers';
import { connectionPairKey, encodeConnections, type ConnectionPair } from '@/lib/exercises/connections';
import type { QuestionAnswerProps } from './QuestionAnswer';
import './ConnectionsAnswer.css';
import { ViewportFit } from './ViewportFit';
import { DirectionChip } from './DirectionChip';

interface MarkedPair { tiles: ConnectionPair; slot: number }

export function ConnectionsAnswer({ question, onAnswer, onIncorrectAttempt, disabled, fitViewport, serverOnly }: QuestionAnswerProps) {
  const board = question.connections!;
  const [pending, setPending] = useState<string | null>(null);
  const [pairs, setPairs] = useState<MarkedPair[]>([]);
  const [wrongSlots, setWrongSlots] = useState<number[]>([]);
  const [phase, setPhase] = useState<'playing' | 'error' | 'complete'>('playing');
  const [message, setMessage] = useState('Há peças extras. Encontre as combinações e deixe as demais livres.');
  const firstMistake = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locked = useRef(false);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const color = (slot: number) => ({ '--connection-color': `hsl(${slot * 52 / Math.max(3,board.requiredPairs-1)} 72% 62%)` }) as CSSProperties;
  const isCorrectPair = (pair: MarkedPair) => board.pairHashes.includes(hashAnswer(connectionPairKey(pair.tiles)));

  function removePair(pair: MarkedPair) {
    if (disabled || locked.current) return;
    setPairs((current) => current.filter((item) => item !== pair));
    setPending(null);
    setMessage('Conexão desfeita. As duas peças estão livres.');
  }

  function pick(id: string) {
    if (disabled || locked.current) return;
    const connected = pairs.find((pair) => pair.tiles.includes(id));
    if (connected) { removePair(connected); return; }
    if (pending === id) { setPending(null); return; }
    if (!pending) { setPending(id); setMessage('Escolha a peça correspondente no outro alfabeto.'); return; }
    if (board.tiles.find((tile) => tile.id === pending)!.script === board.tiles.find((tile) => tile.id === id)!.script) {
      setPending(id); setMessage('Conecte uma peça em hiragana a uma peça em romaji.'); return;
    }
    const usedSlots = new Set(pairs.map((pair) => pair.slot));
    let slot = 0; while (usedSlots.has(slot)) slot++;
    const next: MarkedPair[] = [...pairs, { tiles:[pending,id], slot }];
    setPending(null); setPairs(next);
    setMessage('Conexão marcada. Continue até completar os pares.');
    if (next.length !== board.requiredPairs) return;
    locked.current = true;
    const value = encodeConnections(next.map((pair) => pair.tiles));
    if (serverOnly) {
      setPhase('complete');
      setMessage('Resposta enviada para avaliação.');
      onAnswer(value);
      return;
    }
    const wrong = next.filter((pair) => !isCorrectPair(pair));
    if (!wrong.length) {
      setPhase('complete');
      setMessage(firstMistake.current ? 'Conexões refeitas! O erro desta questão continua registrado.' : 'Tudo certo! Você encontrou todas as combinações.');
      // The first failed board remains the official answer even after the learning retry.
      onAnswer(firstMistake.current ?? value);
      return;
    }
    setWrongSlots(wrong.map((pair) => pair.slot));
    setPhase('error');
    setMessage(`${wrong.length === 1 ? 'Uma conexão incorreta' : `${wrong.length} conexões incorretas`}. Os pares com × serão liberados. Refaça para continuar.`);
    if (firstMistake.current === null) { firstMistake.current = value; onIncorrectAttempt?.(value); }
    timer.current = setTimeout(() => {
      setPairs(next.filter(isCorrectPair)); setWrongSlots([]); setPhase('playing');
      setMessage('Os pares corretos foram mantidos. Refaça as conexões liberadas.');
      locked.current = false;
    }, 1800);
  }

  const inactive = !!disabled || phase !== 'playing';
  return <ViewportFit enabled={fitViewport}><section className={`connections-exercise ${question.kind === 'word-connections' ? 'connections-words' : ''}`} aria-label="Exercício de conexões">
    <header className="connections-title"><span className="connections-icon"><Link2 size={32} aria-hidden="true"/></span><div><div className="connections-name"><h2>Conexões</h2><span lang="ja">ペア合わせ</span></div><p><strong>Encontre {board.requiredPairs} pares</strong> de {question.kind === 'word-connections' ? 'palavras e suas leituras' : 'hiragana e romaji'} correspondentes.</p></div><DirectionChip kind={question.kind} inline labeled /></header>
    <div className="connections-play">
      <div className="connections-grid" role="group" aria-label="Tabuleiro de conexões">
        {board.tiles.map((tile) => {
          const pair = pairs.find((item) => item.tiles.includes(tile.id));
          const wrong = !!pair && wrongSlots.includes(pair.slot);
          return <button key={tile.id} type="button" disabled={inactive} onClick={() => pick(tile.id)}
            className={`connections-tile ${tile.script === 'kana' ? 'connections-kana' : ''} ${pending === tile.id ? 'is-pending' : ''} ${pair ? 'is-paired' : ''} ${wrong ? 'is-wrong' : ''}`}
            style={pair ? color(pair.slot) : undefined} aria-pressed={pending === tile.id || !!pair}
            aria-label={`${tile.script === 'kana' ? 'Hiragana' : 'Romaji'} ${tile.text}${pair ? `, conexão ${pair.slot+1}, toque para desfazer` : ''}`}>
            <span>{tile.text}</span>{pair && <span className="connections-badge" aria-hidden="true">{wrong ? <X size={13}/> : phase === 'complete' || phase === 'error' ? <Check size={13}/> : pair.slot+1}</span>}
          </button>;
        })}
      </div>
      <aside className="connections-summary" aria-label="Pares marcados"><div className="connections-summary-heading"><h3>Pares marcados</h3><span>{pairs.length} / {board.requiredPairs}</span></div>
        <div className="connections-pairs">{Array.from({length:board.requiredPairs},(_,slot) => {
          const pair = pairs.find((item) => item.slot === slot);
          const wrong = wrongSlots.includes(slot);
          if (!pair) return <div key={slot} className="connections-pair is-empty"><span>?</span><ArrowLeftRight size={19} aria-hidden="true"/><span>?</span></div>;
          const a = board.tiles.find((tile) => tile.id === pair.tiles[0])!, b = board.tiles.find((tile) => tile.id === pair.tiles[1])!;
          return <button type="button" key={slot} disabled={inactive} style={color(slot)} className={`connections-pair is-filled ${wrong ? 'is-wrong' : ''}`} onClick={() => removePair(pair)} aria-label={`Desfazer conexão ${slot+1}: ${a.text} e ${b.text}`}>
            <span className="connections-pair-number" aria-hidden="true">{slot+1}</span><span lang="ja">{a.script==='kana'?a.text:b.text}</span><ArrowLeftRight size={18} aria-hidden="true"/><span>{a.script==='romaji'?a.text:b.text}</span>
            {(phase==='error'||phase==='complete') && (wrong?<X size={16} aria-label="Incorreto"/>:<Check size={16} aria-label="Correto"/>)}</button>;
        })}</div><p>Toque em um par marcado para desfazê-lo.</p>
      </aside>
    </div>
    <div className={`connections-feedback ${phase === 'error' ? 'has-error' : ''}`} role="status" aria-live="polite">{message}</div>
    <footer className="connections-footer"><button type="button" disabled={inactive || (!pairs.length && !pending)} onClick={() => {setPairs([]);setPending(null);setMessage('Seleção limpa. As peças continuam nas mesmas posições.');}}><Eraser size={18} aria-hidden="true"/>Limpar seleção</button></footer>
  </section></ViewportFit>;
}

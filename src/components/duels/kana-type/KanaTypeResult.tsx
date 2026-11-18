'use client';

import { useState } from 'react';
import { ChartNoAxesCombined, Crown, Flame, Gauge, History, Keyboard, Layers, RotateCcw, Target, Timer } from 'lucide-react';
import { formatKanaTypeSpeed, formatKanaTypeTime, kanaTypeModeLabel, kanaTypeSpeedLabel, kanaTypeUnit, KANA_TYPE_SCRIPTS,
  type KanaTypeHeatWord, type KanaTypeResult as Result } from '@/lib/duels/kana-type-result';
import { KanaTypeChart } from './KanaTypeChart';

export type SaveStatus = { kind: 'saving' | 'error' } | { kind: 'saved'; previousBest: number | null };

const wordStatuses = { right: 'Correta', wrong: 'Com erro', partial: 'Incompleta' } as const;

function KanaTypeHeatmap({ words, hiragana }: { words: KanaTypeHeatWord[]; hiragana: boolean }) {
  const [selected, setSelected] = useState(0);
  const current = words[selected];
  let min = words[0]?.ms ?? 0;
  let max = min;
  for (const word of words) {
    min = Math.min(min, word.ms);
    max = Math.max(max, word.ms);
  }

  return (
    <section className="kanatype-glass kanatype-heat" aria-labelledby="kanatype-heat-title">
      <div className="kanatype-heat-head">
        <h2 id="kanatype-heat-title"><Flame aria-hidden="true" />Tempo por palavra</h2>
        {current && <div className="kanatype-heat-legend">
          <span>Mais rápida</span><i data-heat="0" /><i data-heat="1" /><i data-heat="2" /><i data-heat="3" /><i data-heat="4" /><span>Mais demorada</span>
        </div>}
      </div>
      {current ? <>
        <ul className="kanatype-heat-words" data-hiragana={hiragana || undefined}>
          {words.map((word, index) => (
            <li key={index}>
              <button type="button" data-heat={max === min ? 2 : Math.min(4, Math.floor((word.ms - min) * 5 / (max - min)))}
                data-error={word.errors > 0 || undefined} aria-pressed={index === selected} lang={hiragana ? 'ja' : undefined}
                onClick={() => setSelected(index)}>{word.word}</button>
            </li>
          ))}
        </ul>
        <p className="kanatype-heat-detail" aria-live="polite">
          <b lang={hiragana ? 'ja' : undefined}>{current.word}</b>
          <span>{formatKanaTypeTime(current.ms)}</span><span>{wordStatuses[current.state]}</span>
          <span>{current.errors} {current.errors === 1 ? 'erro' : 'erros'}</span>
        </p>
      </> : <p className="kanatype-heat-detail">Ainda não há palavras digitadas nesta sessão.</p>}
    </section>
  );
}

export function KanaTypeResult({ result, save, retrySave, restart, openHistory, backToHistory }: {
  result: Result; save?: SaveStatus; retrySave?: () => void; restart: () => void;
  openHistory: () => void; backToHistory?: boolean;
}) {
  const { config, speed, accuracy, elapsedMs } = result.summary;
  const unit = kanaTypeUnit(config.script);
  const hiragana = config.script === 'hiragana';
  const previous = save?.kind === 'saved' ? save.previousBest : null;
  const record = save?.kind === 'saved' && speed > (previous ?? 0);
  const recordLabel = backToHistory ? 'Recorde na data do treino' : 'Novo recorde pessoal';
  const bestLabel = previous === null ? null : `Recorde mantido. Melhor marca: ${formatKanaTypeSpeed(previous)} ${unit}.`;
  const points = result.samples.map((point) => ({ ...point, at: point.ms, label: formatKanaTypeTime(point.ms) }));

  return (
    <section className="kanatype-results" aria-label="Resultado do treino">
      <div className="kanatype-glass kanatype-overview">
        <div className="kanatype-result-score">
          <dl>
            <div>
              <dt className="kanatype-score-unit" title={(!record && bestLabel) || kanaTypeSpeedLabel(config.script)}>
                {unit}
                {record && <span className="kanatype-record-crown" title={recordLabel} aria-hidden="true"><Crown size={14} /></span>}
              </dt>
              <dd>{formatKanaTypeSpeed(speed)}</dd>
            </div>
            <div><dt>Precisão</dt><dd>{accuracy}<small>%</small></dd></div>
          </dl>
        </div>
        <KanaTypeChart points={points} unit={unit} title="Desempenho" axis="Tempo de sessão" />
      </div>

      <span className="sr-only" role="status">
        {save?.kind === 'saving' ? 'Salvando treino…'
          : save?.kind === 'saved' ? record ? recordLabel : bestLabel ?? 'Treino salvo.' : ''}
      </span>

      <dl className="kanatype-glass kanatype-result-details">
        <div>
          <dt><Layers aria-hidden="true" />Modo</dt>
          <dd>{kanaTypeModeLabel(config)}</dd>
          <dd className="kanatype-metric-note">{KANA_TYPE_SCRIPTS[config.script]}</dd>
        </div>
        <div>
          <dt><Gauge aria-hidden="true" />Velocidade bruta</dt>
          <dd>{formatKanaTypeSpeed(result.raw)} <small>{unit}</small></dd>
        </div>
        <div>
          <dt><Keyboard aria-hidden="true" />{hiragana ? 'Kana' : 'Caracteres'}</dt>
          <dd className="kanatype-counts"><b>{result.units.correct}</b><b>{result.units.wrong}</b><b>{result.units.extra}</b><b>{result.units.missing}</b></dd>
          <dd className="kanatype-metric-note">certos / errados / extras / faltantes</dd>
        </div>
        <div>
          <dt><Target aria-hidden="true" />Palavras</dt>
          <dd>{result.rightWords} <span className="kanatype-metric-note">{result.rightWords === 1 ? 'certa' : 'certas'}</span> · {result.wrongWords} <span className="kanatype-metric-note">{result.wrongWords === 1 ? 'errada' : 'erradas'}</span></dd>
          <dd className="kanatype-metric-note">{result.errors} {result.errors === 1 ? 'erro durante o teste' : 'erros durante o teste'}</dd>
        </div>
        <div>
          <dt><ChartNoAxesCombined aria-hidden="true" />Consistência</dt>
          <dd>{result.consistency}%</dd>
        </div>
        <div>
          <dt><Timer aria-hidden="true" />Tempo</dt>
          <dd>{formatKanaTypeTime(elapsedMs)}</dd>
        </div>
      </dl>

      <KanaTypeHeatmap words={result.heat} hiragana={hiragana} />

      {save?.kind === 'error' && (
        <div className="kanatype-save-error" role="alert">
          <span>Falha ao salvar o treino.</span><button type="button" onClick={retrySave}>Tentar salvar</button>
        </div>
      )}
      <div className="kanatype-result-actions">
        <button className="kanatype-action is-primary" type="button" onClick={restart}><RotateCcw aria-hidden="true" />Tentar novamente</button>
        <button className="kanatype-action" type="button" disabled={save?.kind === 'saving'} onClick={openHistory}>
          <History aria-hidden="true" />{backToHistory ? 'Voltar ao histórico' : 'Ver histórico'}
        </button>
      </div>
    </section>
  );
}

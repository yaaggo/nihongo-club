'use client';

import { useEffect, useState } from 'react';
import { ChevronRight, Trophy } from 'lucide-react';
import { formatKanaTypeSpeed, formatKanaTypeTime, kanaTypeModeLabel, kanaTypeUnit, KANA_TYPE_AMOUNTS, KANA_TYPE_DURATIONS, KANA_TYPE_SCRIPTS,
  type KanaTypeConfig, type KanaTypeSavedResult, type KanaTypeSavedSummary } from '@/lib/duels/kana-type-result';
import type { KanaTypeScript } from '@/lib/duels/kana-type';
import { KanaTypeChart } from './KanaTypeChart';
import { KanaTypeResult } from './KanaTypeResult';

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const endpoint = '/api/duels/kana-type';

interface HistoryPage { sessions: KanaTypeSavedSummary[]; best: number | null; hasMore: boolean }
type Detail = { id: string; state: 'loading' | 'error' } | { id: string; state: 'ready'; saved: KanaTypeSavedResult };

export function KanaTypeHistory({ current, replay }: { current: KanaTypeConfig; replay: (config: KanaTypeConfig) => void }) {
  const [config, setConfig] = useState(current);
  const [detail, setDetail] = useState<Detail | null>(null);
  const variant = `${config.mode}:${config.goal}`;
  const modes: KanaTypeConfig[] = [
    ...KANA_TYPE_DURATIONS.map((goal): KanaTypeConfig => ({ mode: 'time', goal, script: config.script })),
    ...KANA_TYPE_AMOUNTS.map((goal): KanaTypeConfig => ({ mode: 'words', goal, script: config.script })),
  ];

  function open(id: string) {
    setDetail({ id, state: 'loading' });
    void fetch(`${endpoint}?id=${encodeURIComponent(id)}`, { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const saved = await response.json() as KanaTypeSavedResult;
        setDetail((selected) => selected?.id === id ? { id, state: 'ready', saved } : selected);
      }).catch(() => setDetail((selected) => selected?.id === id ? { id, state: 'error' } : selected));
  }

  return (
    <section aria-label="Histórico de treinos" className="kanatype-history">
      <div className="kanatype-history-stack" hidden={detail !== null}>
        <div className="kanatype-history-filters">
          <div role="group" aria-label="Escrita">
            {(Object.entries(KANA_TYPE_SCRIPTS) as [KanaTypeScript, string][]).map(([script, label]) => (
              <button className="kanatype-action" key={script} type="button" aria-pressed={config.script === script}
                onClick={() => setConfig({ ...config, script })}>{label}</button>
            ))}
          </div>
          <label><span>Modo</span>
            <select value={variant} onChange={(event) => {
              const next = modes.find((mode) => `${mode.mode}:${mode.goal}` === event.target.value);
              if (next) setConfig(next);
            }}>
              {modes.map((mode) => <option key={`${mode.mode}:${mode.goal}`} value={`${mode.mode}:${mode.goal}`}>{kanaTypeModeLabel(mode)}</option>)}
            </select>
          </label>
        </div>
        <HistoryList key={`${config.script}:${variant}`} config={config} open={open} />
      </div>
      {detail?.state === 'loading' && <p className="kanatype-history-message" role="status">Carregando treino…</p>}
      {detail?.state === 'error' && <div className="kanatype-history-message">
        <p role="status">Não foi possível abrir o treino.</p>
        <button className="kanatype-action" type="button" onClick={() => open(detail.id)}>Tentar novamente</button>
        <button className="kanatype-action" type="button" onClick={() => setDetail(null)}>Voltar à lista</button>
      </div>}
      {detail?.state === 'ready' && <KanaTypeResult key={detail.id} result={detail.saved.result} backToHistory
        save={{ kind: 'saved', previousBest: detail.saved.previousBest }} openHistory={() => setDetail(null)}
        restart={() => replay(detail.saved.summary.config)} />}
    </section>
  );
}

function HistoryList({ config, open }: { config: KanaTypeConfig; open: (id: string) => void }) {
  const [page, setPage] = useState<HistoryPage | null>(null);
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState(-1);
  const [failed, setFailed] = useState(false);
  const unit = kanaTypeUnit(config.script);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ script: config.script, mode: config.mode, goal: String(config.goal), offset: String(offset) });
    void fetch(`${endpoint}?${params}`, { cache: 'no-store', signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error();
      const next = await response.json() as HistoryPage;
      if (controller.signal.aborted) return;
      setPage((current) => {
        if (!current || !offset) return next;
        const known = new Set(current.sessions.map(({ id }) => id));
        return { ...next, sessions: [...current.sessions, ...next.sessions.filter(({ id }) => !known.has(id))] };
      });
      setLoaded(offset);
      setFailed(false);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [config, offset, revision]);

  const points = (page?.sessions.slice(0, 20) ?? []).reverse()
    .map((entry, index) => ({ at: index, speed: entry.summary.speed, label: day.format(new Date(entry.createdAt)) }));

  return (
    <>
      {points.length > 0 && <div className="kanatype-glass kanatype-history-chart">
        {page?.best != null && <p className="kanatype-history-best"><Trophy aria-hidden="true" />Recorde <strong>{formatKanaTypeSpeed(page.best)} {unit}</strong></p>}
        <KanaTypeChart points={points} unit={unit} title="Evolução" axis="Últimos 20 treinos" />
      </div>}
      {!!page?.sessions.length && <ul className="kanatype-glass kanatype-history-list">
        {page.sessions.map((entry) => (
          <li key={entry.id}>
            <button type="button" onClick={() => open(entry.id)}>
              <time dateTime={entry.createdAt}>{dateTime.format(new Date(entry.createdAt))}</time>
              <span><b>{formatKanaTypeSpeed(entry.summary.speed)}</b> {unit}</span>
              <span>{entry.summary.accuracy}%</span><span>{formatKanaTypeTime(entry.summary.elapsedMs)}</span>
              <ChevronRight aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>}
      {failed ? <div className="kanatype-history-message">
        <p role="status">Não foi possível carregar o histórico.</p>
        <button className="kanatype-action" type="button" onClick={() => { setFailed(false); setRevision((value) => value + 1); }}>Tentar novamente</button>
      </div>
      : !page ? <p className="kanatype-history-message" role="status">Carregando histórico…</p>
      : !page.sessions.length ? <p className="kanatype-glass kanatype-history-message" role="status">Seus treinos nesse modo aparecerão aqui.</p>
      : page.hasMore && <button className="kanatype-action" type="button" disabled={loaded !== offset}
        onClick={() => setOffset((value) => value + 20)}>{loaded === offset ? 'Mostrar anteriores' : 'Carregando…'}</button>}
    </>
  );
}

'use client';

import { useId, useState, type KeyboardEvent } from 'react';
import { formatKanaTypeSpeed } from '@/lib/duels/kana-type-result';

interface ChartPoint { at: number; label: string; speed: number; raw?: number; errors?: number }
const height = 128;
const width = 900;
const grid = [1, .75, .5, .25, 0];

export function KanaTypeChart({ points, unit, title, axis }: {
  points: ChartPoint[]; unit: 'WPM' | 'KPM'; title: string; axis: string;
}) {
  const id = useId();
  const [cursor, setCursor] = useState<number | null>(null);
  const last = points.length - 1;
  if (last < 0) return null;

  const active = Math.min(cursor ?? last, last);
  const current = points[active];
  const detailed = current.raw !== undefined;
  const maxRate = Math.max(4, ...points.flatMap((point) => [point.speed, point.raw ?? 0]));
  const power = 10 ** Math.floor(Math.log10(maxRate / 4));
  const step = ([1, 2, 2.5, 5, 10].find((value) => value * power * 4 >= maxRate) ?? 10) * power;
  const maxErrors = Math.max(4, Math.ceil(Math.max(0, ...points.map((p) => p.errors ?? 0)) / 4) * 4);
  const axisMaximum = points[last].at;
  const x = (point: ChartPoint) => last === 0 || !axisMaximum ? width / 2 : point.at * width / axisMaximum;
  const y = (value: number) => height * (1 - value / (step * 4));
  const speedLine = points.map((point) => `${x(point)},${y(point.speed)}`).join(' ');
  const rawLine = detailed ? points.map((point) => `${x(point)},${y(point.raw ?? 0)}`).join(' ') : null;
  const ticks = last ? [...new Set([0, Math.round(last / 4), Math.round(last / 2), Math.round(last * .75), last])] : [0];
  const errorLabel = `${current.errors} ${current.errors === 1 ? 'erro' : 'erros'}`;
  const selection = `${current.label} · ${formatKanaTypeSpeed(current.speed)} ${unit}${detailed ? ` · ${errorLabel}` : ''}`;

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const key = event.key;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) return;
    event.preventDefault();
    if (key === 'Home' || key === 'End') setCursor(key === 'Home' ? 0 : last);
    else setCursor(Math.max(0, Math.min(last, active + (key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1))));
  }

  return (
    <figure className="kanatype-chart">
      <figcaption className="kanatype-chart-head" id={id}>
        <strong>{title}</strong>
        <div className="kanatype-chart-legend">
          <span><i data-kind="speed" />{unit}</span>
          {detailed && <><span><i data-kind="raw" />Bruta</span><span><i data-kind="errors" />Erros</span></>}
        </div>
      </figcaption>
      <div className="kanatype-chart-body" data-detailed={detailed || undefined}>
        <div className="kanatype-chart-ticks" aria-hidden="true">
          {grid.map((value) => <span key={value}>{Number((value * step * 4).toFixed(1))}</span>)}
        </div>
        <div className="kanatype-chart-plot" role={last ? 'slider' : 'img'} aria-labelledby={id}
          tabIndex={last ? 0 : undefined} aria-valuemin={last ? 1 : undefined} aria-valuemax={last ? points.length : undefined}
          aria-valuenow={last ? active + 1 : undefined} aria-valuetext={last ? selection : undefined}
          aria-description={last ? undefined : selection} onKeyDown={move}
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const position = (event.clientX - box.left) / box.width * width;
            const index = points.reduce((nearest, point, i) => Math.abs(x(point) - position) < Math.abs(x(points[nearest]) - position) ? i : nearest, 0);
            setCursor(index);
          }} onPointerLeave={() => setCursor(null)}>
          <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#f35d65" stopOpacity=".22" /><stop offset="100%" stopColor="#f35d65" stopOpacity=".015" />
              </linearGradient>
            </defs>
            {grid.map((value) => <line className="kanatype-chart-grid" key={value} x1="0" x2={width} y1={height * value} y2={height * value} />)}
            {last > 0 && <polygon points={`${speedLine} ${x(points[last])},${height} ${x(points[0])},${height}`} fill={`url(#${id}-fill)`} />}
            {rawLine && <polyline className="kanatype-chart-line" data-kind="raw" points={rawLine} vectorEffect="non-scaling-stroke" />}
            <polyline className="kanatype-chart-line" data-kind="speed" points={speedLine} vectorEffect="non-scaling-stroke" />
            {detailed && points.map((point, index) => point.errors ? (
              <line key={index} className="kanatype-chart-error" x1={x(point)} x2={x(point)}
                y1={height - (point.errors / maxErrors) * height} y2={height} vectorEffect="non-scaling-stroke" />
            ) : null)}
            <line className="kanatype-chart-guide" x1={x(current)} x2={x(current)} y1="0" y2={height} vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="kanatype-chart-marker" style={{ left: `${x(current) / width * 100}%`, top: `${y(current.speed) / height * 100}%` }} />
          <div className="kanatype-chart-axis" aria-hidden="true">
            {ticks.map((index) => <span key={index} style={{ left: `${x(points[index]) / width * 100}%` }}>{points[index].label}</span>)}
          </div>
        </div>
        {detailed && <div className="kanatype-chart-ticks" aria-hidden="true">
          {grid.map((value) => <span key={value}>{value * maxErrors}</span>)}
        </div>}
      </div>
      <div className="kanatype-chart-tail">
        <span>{axis}</span>
        <span>{current.label} · <b>{formatKanaTypeSpeed(current.speed)} {unit}</b>
          {detailed && <> · Bruta {formatKanaTypeSpeed(current.raw!)} · {errorLabel}</>}</span>
      </div>
    </figure>
  );
}

'use client';

import { useId, useState } from 'react';
import { BookOpen, Layers, Repeat2, Swords } from 'lucide-react';
import type { ActivityMetric, ActivityPoint } from '@/lib/profile/dashboard-activity';

const metrics = {
  exercisesAttempted: ['Exercícios tentados', '#ff777d'],
  exercisesFinished: ['Exercícios finalizados', '#ffab86'],
  duelsPlayed: ['Duelos disputados', '#b9a4fc'],
  duelsWon: ['Duelos vencidos', '#80dcb7'],
  duelsLost: ['Duelos perdidos', '#f59da9'],
  flashcardsUnique: ['Flashcards únicos', '#ffd38b'],
  flashcardRounds: ['Rodadas de flashcards', '#ffad79'],
} satisfies Record<ActivityMetric, [string, string]>;

const categories = [
  { title: 'Exercícios', icon: BookOpen, options: ['exercisesAttempted', 'exercisesFinished'] },
  { title: 'Duelos', icon: Swords, options: ['duelsPlayed', 'duelsWon', 'duelsLost'] },
  { title: 'Flashcards', icon: Layers, options: ['flashcardsUnique', 'flashcardRounds'] },
] satisfies { title: string; icon: typeof BookOpen; options: ActivityMetric[] }[];

const dateLabel = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;
const plot = { left: 30, right: 421, top: 14, bottom: 146, width: 434, height: 171 };

function ActivityLine({ points, metric }: { points: ActivityPoint[]; metric: ActivityMetric }) {
  const id = useId();
  const [cursor, setCursor] = useState<number | null>(null);
  const values = points.map(point => point[metric]);
  const maximum = Math.max(1, ...values);
  const step = Math.max(1, Math.ceil(maximum / 4));
  const ticks = Math.min(4, Math.ceil(maximum / step));
  const ceiling = ticks * step;
  const x = (index: number) => plot.left + index * (plot.right - plot.left) / Math.max(1, points.length - 1);
  const y = (value: number) => plot.bottom - value * (plot.bottom - plot.top) / ceiling;
  const line = values.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index)},${y(value)}`).join(' ');
  const labels = [...new Set([0, Math.round((points.length - 1) / 3), Math.round((points.length - 1) * 2 / 3), points.length - 1])];
  const [label, color] = metrics[metric];
  const selected = cursor ?? points.length - 1;
  const current = points[selected];
  return <div className="activity-line" style={{ color }}>
    <div className="activity-line-readout">
      <span>{current ? dateLabel(current.day) : '—'}</span>
      <strong>{current?.[metric] ?? 0}</strong>
    </div>
    <svg viewBox={`0 0 ${plot.width} ${plot.height}`} aria-hidden="true"
      onPointerMove={event => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const position = (event.clientX - bounds.left) / bounds.width * plot.width;
        setCursor(Math.min(points.length - 1, Math.max(0, Math.round((position - plot.left) / (plot.right - plot.left) * (points.length - 1)))));
      }}
      onPointerLeave={() => setCursor(null)}>
      <defs><linearGradient id={id} x2="0" y2="1">
        <stop stopColor="currentColor" stopOpacity=".28"/><stop offset="1" stopColor="currentColor" stopOpacity=".01"/>
      </linearGradient></defs>
      {Array.from({ length: ticks + 1 }, (_, index) => {
        const value = index * step;
        return <g key={value}><line x1={plot.left} x2={plot.right} y1={y(value)} y2={y(value)}/><text x={plot.left - 7} y={y(value) + 4} textAnchor="end">{value}</text></g>;
      })}
      <path className="activity-line-fill" d={`${line} L${plot.right},${plot.bottom} H${plot.left} Z`} fill={`url(#${id})`}/>
      <path className="activity-line-stroke" d={line} pathLength="1" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
      {current && <g className="activity-line-marker">
        <path d={`M${x(selected)},${plot.top} V${plot.bottom}`}/>
        <circle cx={x(selected)} cy={y(current[metric])} r="4.5"/>
      </g>}
      {labels.map(index => <text key={index} x={x(index)} y={plot.height - 6} textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}>{dateLabel(points[index].day)}</text>)}
    </svg>
    <input className="activity-line-access" type="range" min="0" max={points.length - 1} value={selected}
      aria-label={`Dia do gráfico de ${label.toLowerCase()}`} aria-valuetext={current ? `${dateLabel(current.day)}: ${current[metric]}` : undefined}
      onChange={event => setCursor(Number(event.currentTarget.value))}/>
  </div>;
}

export function ActivityChart({ points }: { points: ActivityPoint[] }) {
  const [period, setPeriod] = useState<7 | 30>(30);
  const [metric, setMetric] = useState<ActivityMetric>('exercisesAttempted');
  const [categoryMetrics, setCategoryMetrics] = useState<ActivityMetric[]>(['exercisesAttempted', 'duelsPlayed', 'flashcardsUnique']);
  const visible = points.slice(-period);

  function choose(index: number) {
    const options: ActivityMetric[] = categories[index].options;
    const current = categoryMetrics[index];
    const next = options.includes(metric) ? options[(options.indexOf(current) + 1) % options.length] : current;
    setCategoryMetrics(previous => previous.map((value, row) => row === index ? next : value));
    setMetric(next);
  }

  return <>
    <div className="activity-chart-heading">
      <h3>{metrics[metric][0]}</h3>
      <div className="activity-period" aria-label="Período">
        {([7, 30] as const).map(days => <button key={days} type="button" aria-pressed={period === days} onClick={() => setPeriod(days)}>{days} dias</button>)}
      </div>
    </div>
    <div className="activity-chart-body">
      <ActivityLine key={`${metric}-${period}`} points={visible} metric={metric}/>
      <div className="activity-series" aria-label="Métricas de atividade">
        {categories.map(({ title, icon: Icon }, index) => {
          const active = categoryMetrics[index];
          const [label, color] = metrics[active];
          const total = visible.reduce((sum, point) => sum + point[active], 0);
          return <button key={title} type="button" aria-pressed={metric === active} onClick={() => choose(index)}>
            <Icon size={15} style={{ color }} aria-hidden="true"/>
            <span><strong>{title}</strong><small>{label.replace(`${title} `, '')}</small></span>
            <b>{total}</b><Repeat2 size={13} className="activity-series-cycle" aria-hidden="true"/>
          </button>;
        })}
      </div>
    </div>
  </>;
}

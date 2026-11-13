'use client';

import { useId, useLayoutEffect, useRef, useState } from 'react';
import { BookOpen, Layers, Repeat2, Swords } from 'lucide-react';
import type { ActivityMetric, ActivityPoint } from '@/lib/profile/dashboard-activity';

const metrics = {
  exercisesAttempted: ['Tentados', '#ff777d'],
  exercisesFinished: ['Finalizados', '#ffab86'],
  duelsPlayed: ['Disputados', '#b9a4fc'],
  duelsWon: ['Vencidos', '#80dcb7'],
  duelsLost: ['Perdidos', '#f59da9'],
  flashcardsAnswered: ['Respostas', '#ffe9a8'],
  flashcardsUnique: ['Únicos', '#ffd38b'],
  flashcardRounds: ['Rodadas', '#ffad79'],
} satisfies Record<ActivityMetric, [string, string]>;

const categories: { title: string; icon: typeof BookOpen; options: ActivityMetric[] }[] = [
  { title: 'Exercícios', icon: BookOpen, options: ['exercisesAttempted', 'exercisesFinished'] },
  { title: 'Duelos', icon: Swords, options: ['duelsPlayed', 'duelsWon', 'duelsLost'] },
  { title: 'Flashcards', icon: Layers, options: ['flashcardsAnswered', 'flashcardsUnique', 'flashcardRounds'] },
];

const dateLabel = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;
const plot = { left: 38, right: 624, top: 14, bottom: 222, width: 646, height: 254 };

function linePath(heights: number[]) {
  return heights.map((height, index) =>
    `${index === 0 ? 'M' : 'L'}${plot.left + index * (plot.right - plot.left) / (heights.length - 1)},${height}`,
  ).join(' ');
}

function areaPath(line: string) {
  return `${line} L${plot.right},${plot.bottom} H${plot.left} Z`;
}

function ActivityLine({ points, metric, label }: { points: ActivityPoint[]; metric: ActivityMetric; label: string }) {
  const id = useId();
  const [cursor, setCursor] = useState<string | null>(null);
  const stroke = useRef<SVGPathElement>(null);
  const area = useRef<SVGPathElement>(null);
  const rendered = useRef<number[]>(null);
  const values = points.map(point => point[metric]);
  const maximum = Math.max(1, ...values);
  const step = Math.max(1, Math.ceil(maximum / 4));
  const ticks = Math.min(4, Math.ceil(maximum / step));
  const ceiling = ticks * step;
  const x = (index: number) => points.length === 1
    ? (plot.left + plot.right) / 2
    : plot.left + index * (plot.right - plot.left) / (points.length - 1);
  const y = (value: number) => plot.bottom - value * (plot.bottom - plot.top) / ceiling;
  // A common sample grid lets the line interpolate across metrics and date ranges.
  const heightKey = Array.from({ length: 175 }, (_, index) => {
    const at = index * (values.length - 1) / 174;
    const left = Math.floor(at);
    return y(values[left] + ((values[left + 1] ?? values[left]) - values[left]) * (at - left)).toFixed(2);
  }).join(',');
  useLayoutEffect(() => {
    const target = heightKey.split(',').map(Number);
    if (points.length === 1) {
      rendered.current = null;
      return;
    }
    function draw(heights: number[]) {
      rendered.current = heights;
      const line = linePath(heights);
      stroke.current?.setAttribute('d', line);
      area.current?.setAttribute('d', areaPath(line));
    }
    const previous = rendered.current ?? target;
    if (!rendered.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    function animate(now: number) {
      const progress = Math.min(1, (now - start) / 420);
      const eased = 1 - (1 - progress) ** 3;
      draw(target.map((height, index) => previous[index] + (height - previous[index]) * eased));
      if (progress < 1) frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [heightKey, points.length]);
  const labels = [...new Set([0, Math.round((points.length - 1) / 3), Math.round((points.length - 1) * 2 / 3), points.length - 1])];
  const [, color] = metrics[metric];
  const selection = points.findIndex(point => point.day === cursor);
  const selected = selection < 0 ? points.length - 1 : selection;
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
        const index = Math.min(points.length - 1, Math.max(0, Math.round((position - plot.left) / (plot.right - plot.left) * (points.length - 1))));
        setCursor(points[index].day);
      }}
      onPointerLeave={() => setCursor(null)}>
      <defs><linearGradient id={id} x2="0" y2="1">
        <stop stopColor="currentColor" stopOpacity=".28"/><stop offset="1" stopColor="currentColor" stopOpacity=".01"/>
      </linearGradient></defs>
      {Array.from({ length: ticks + 1 }, (_, index) => {
        const value = index * step;
        return <g key={value}><line x1={plot.left} x2={plot.right} y1={y(value)} y2={y(value)}/><text x={plot.left - 7} y={y(value) + 4} textAnchor="end">{value}</text></g>;
      })}
      {points.length > 1 && <>
        <path ref={area} className="activity-line-fill" fill={`url(#${id})`}/>
        <path ref={stroke} className="activity-line-stroke" pathLength="1" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
      </>}
      {current && <g className="activity-line-marker" key={metric}>
        <path d={`M${x(selected)},${plot.top} V${plot.bottom}`}/>
        <circle cx={x(selected)} cy={y(current[metric])} r="4.5"/>
      </g>}
      {labels.map(index => <text key={index} x={x(index)} y={plot.height - 6} textAnchor={points.length === 1 ? 'middle' : index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}>{dateLabel(points[index].day)}</text>)}
    </svg>
    {points.length > 1 && <input className="activity-line-access" type="range" min="0" max={points.length - 1} value={selected}
      aria-label={`Dia do gráfico de ${label.toLowerCase()}`} aria-valuetext={current ? `${dateLabel(current.day)}: ${current[metric]}` : undefined}
      onChange={event => setCursor(points[Number(event.currentTarget.value)].day)}/>}
  </div>;
}

export function ActivityChart({ points }: { points: ActivityPoint[] }) {
  const [period, setPeriod] = useState<7 | 30>(30);
  const [metric, setMetric] = useState<ActivityMetric>('exercisesAttempted');
  const [categoryMetrics, setCategoryMetrics] = useState<ActivityMetric[]>(['exercisesAttempted', 'duelsPlayed', 'flashcardsAnswered']);
  const visible = points.slice(-period);
  const category = categories.find(({ options }) => options.includes(metric))!;

  function choose(index: number) {
    const options: ActivityMetric[] = categories[index].options;
    const current = categoryMetrics[index];
    const next = options.includes(metric) ? options[(options.indexOf(current) + 1) % options.length] : current;
    setCategoryMetrics(previous => previous.map((value, row) => row === index ? next : value));
    setMetric(next);
  }

  return <>
    <div className="activity-chart-heading">
      <div className="activity-series" role="group" aria-label="Métricas de atividade">
        {categories.map(({ title, icon: Icon }, index) => {
          const active = categoryMetrics[index];
          const [label, color] = metrics[active];
          const selected = metric === active;
          return <button key={title} type="button" aria-pressed={selected} aria-label={`${title}: ${label.toLowerCase()}`} onClick={() => choose(index)}>
            <Icon className="activity-series-icon" size={22} style={{ color }} aria-hidden="true"/>
            <span className="activity-series-reveal" aria-hidden="true"><span>
              <strong>{title}</strong>
              <small key={active}>{label}<Repeat2 size={12}/></small>
            </span></span>
          </button>;
        })}
      </div>
      <div className="activity-period" role="group" aria-label="Período" data-period={period}>
        {([7, 30] as const).map(days => <button key={days} type="button" aria-pressed={period === days} onClick={() => setPeriod(days)}>{days} dias</button>)}
      </div>
    </div>
    {visible.length ? <ActivityLine points={visible} metric={metric} label={`${category.title} ${metrics[metric][0]}`}/>
      : <p className="activity-streak-message" role="status">Seu histórico aparece aqui após a primeira atividade.</p>}
  </>;
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Lightbulb, Volume2, X } from 'lucide-react';
import { FocusCounter, FocusScreen } from '@/components/ui/FocusScreen';
import { ViewportFit } from '@/components/exercises/ViewportFit';
import { ActivityCelebration } from '@/components/completion/ActivityCelebration';
import { playJapaneseText } from '@/lib/audio/speech';
import { usePreloadJapanese } from '@/lib/audio/use-preload-japanese';
import { pressToPlay } from '@/lib/audio/press-to-play';
import { playSfx } from '@/lib/audio/sfx';
import type { ActivityCompletion } from '@/lib/journey/completion';
import type { LessonExample, LessonSlide } from '@/lib/content/regras';
import './RuleLesson.css';

const hasKana = (text: string) => /[぀-ゟ]/.test(text);

function ExampleButton({ example }: { example: LessonExample }) {
  return <button type="button" className="rule-lesson-example" {...pressToPlay(() => playJapaneseText(example.kana))} title={`Ouvir "${example.kana}"`}>
    <span lang="ja">{example.kana}</span><span>{example.romaji}</span><span>{example.meaning}</span>
    <Volume2 size={14} aria-hidden="true" />
  </button>;
}

/** Lição dos módulos de regra de leitura: uma ideia por tela, exemplos com áudio e uma verificação rápida antes de seguir. */
export function RuleLesson({ slides, moduleTitle, stageSlug, moduleId, symbol }: { slides: LessonSlide[]; moduleTitle: string; stageSlug: string; moduleId: string; symbol: string }) {
  const journeyHref = `/stage/${stageSlug}/module/${moduleId}`;
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [completion, setCompletion] = useState<ActivityCompletion | null | undefined>(undefined);
  const sending = useRef(false);
  const slide = slides[index];
  const check = slide?.check;
  usePreloadJapanese([...(slide?.examples ?? []).map((example) => example.kana), check?.audio]);
  const solved = !check || selected === check.answer;
  const last = index === slides.length - 1;

  const finish = useCallback(async () => {
    if (sending.current) return;
    sending.current = true; setSaving(true); setError('');
    try {
      const res = await fetch(`/api/modules/${moduleId}/steps/learn/complete`, { method: 'POST' });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Não foi possível salvar seu progresso.');
      const data = await res.json().catch(() => null);
      setCompletion(data?.completion ?? null);
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível salvar seu progresso.'); }
    finally { sending.current = false; setSaving(false); }
  }, [moduleId]);

  const next = useCallback(() => {
    if (!solved || saving) return;
    if (last) { void finish(); return; }
    setIndex((value) => value + 1); setSelected(null);
  }, [solved, saving, last, finish]);
  const previous = useCallback(() => { if (index > 0) { setIndex((value) => value - 1); setSelected(null); } }, [index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (completion !== undefined || event.target instanceof HTMLInputElement) return;
      if (event.key === 'ArrowRight') next();
      if (event.key === 'ArrowLeft') previous();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, previous, completion]);

  if (completion !== undefined) return <ActivityCelebration completion={completion} activityTitle={`Lição de ${moduleTitle}`} title="Lição concluída!" character={symbol} journeyHref={journeyHref} />;
  if (!slide) return null;

  function choose(option: string) {
    if (!check || solved) return;
    playSfx(option === check.answer ? 'correct' : 'wrong');
    setSelected(option);
  }

  // Respostas curtas (kana soltos ou números) ficam numa fileira de teclas, como nas questões de caractere.
  const kanaOptions = check?.options.every((option) => [...option].length <= 3);
  return <FocusScreen backHref={journeyHref} backLabel="Voltar para a jornada" value={index + 1} max={slides.length} progressLabel="Progresso da lição" right={<FocusCounter current={index + 1} total={slides.length} />}>
    {/* Como nas perguntas, a tela inteira da lição encolhe para caber sem rolagem (celular e computador baixo). */}
    <ViewportFit enabled fill={false} key={index}>
    <section className="rule-lesson" aria-labelledby="rule-lesson-title">
      <header>
        <p>LIÇÃO · {moduleTitle.toUpperCase()}</p>
        <h1 id="rule-lesson-title">{slide.title}</h1>
        <span>{slide.text}</span>
      </header>

      {(slide.table || slide.pairs || slide.examples) && <div className="rule-lesson-card">
        {slide.table && <dl className="rule-lesson-table">{slide.table.map((row) => <div key={row.label}>
          <dt lang="ja">{row.label}</dt><dd><strong>{row.value}</strong>{row.note && <span lang="ja">{row.note}</span>}</dd>
        </div>)}</dl>}
        {slide.pairs && <div className="rule-lesson-pairs">{slide.pairs.map(([a, b]) => <div key={a.kana + b.kana} className="rule-lesson-pair">
          <ExampleButton example={a} /><span className="rule-lesson-versus" aria-hidden="true">×</span><ExampleButton example={b} />
        </div>)}</div>}
        {slide.examples && <div className="rule-lesson-examples" data-count={slide.examples.length}>{slide.examples.map((example) => <ExampleButton key={example.kana} example={example} />)}</div>}
      </div>}

      {check && <div className="rule-lesson-card rule-lesson-check">
        <h2><Lightbulb size={17} aria-hidden="true" /> {check.question}</h2>
        {(check.prompt || check.audio) && <div className="rule-lesson-prompt">
          {check.prompt && <span lang="ja">{check.prompt}</span>}
          {check.audio && <button type="button" {...pressToPlay(() => playJapaneseText(check.audio!))} aria-label="Ouvir" title="Ouvir"><Volume2 size={20} /></button>}
        </div>}
        <div className="rule-lesson-options" data-kana={kanaOptions ? 'true' : undefined} role="group" aria-label="Escolha uma resposta">
          {check.options.map((option) => <button key={option} type="button" lang={hasKana(option) ? 'ja' : undefined} disabled={solved}
            className={selected === option ? option === check.answer ? 'is-correct' : 'is-wrong' : solved && option === check.answer ? 'is-correct' : ''}
            onClick={() => choose(option)}>{option}</button>)}
        </div>
        {selected && <p className={`rule-lesson-feedback ${solved ? 'is-correct' : ''}`} role="status">
          {solved ? <><Check size={16} /> {check.explanation}</> : <><X size={16} /> Ainda não. Tente outra opção.</>}
        </p>}
      </div>}

      {error && <p className="rule-lesson-error" role="alert">{error}</p>}
      <div className="rule-lesson-actions">
        {index === 0 ? <Link href={journeyHref}><ArrowLeft size={16} /> Jornada</Link>
          : <button type="button" className="is-secondary" onClick={previous}><ArrowLeft size={16} /> Anterior</button>}
        <button type="button" disabled={!solved || saving} onClick={next}>
          {saving ? 'Salvando…' : last ? 'Concluir lição' : 'Próximo'}<ArrowRight size={16} />
        </button>
      </div>
    </section>
    </ViewportFit>
  </FocusScreen>;
}

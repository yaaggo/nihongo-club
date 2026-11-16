'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Check, Search, Volume2, X } from 'lucide-react';
import type { Word } from '@/types';
import { playJapaneseText, preloadJapaneseText } from '@/lib/audio/speech';
import {
  HIRAGANA_BASIC_ROWS, HIRAGANA_DAKUTEN_ROWS, HIRAGANA_YOON_ROWS,
  HIRAGANA_SMALL_ROWS, syllabaryVocabulary, toKatakana, type SyllableCell,
} from '@/lib/content/syllabary';
import './Silabario.css';

interface SilabarioModalProps {
  isOpen: boolean;
  onClose: () => void;
  seenCharacters: string[];
  allWords: Word[];
  completedModuleIds?: string[];
}
const sections = [
  { title: 'Sons básicos', japanese: '清音', rows: HIRAGANA_BASIC_ROWS },
  { title: 'Dakuten e handakuten', japanese: '濁音・半濁音', rows: HIRAGANA_DAKUTEN_ROWS },
  { title: 'Sons combinados', japanese: '拗音', rows: HIRAGANA_YOON_ROWS },
  { title: 'Kana pequenos', japanese: '小書き', rows: HIRAGANA_SMALL_ROWS },
];
const tabs = [
  { key: 'hiragana', label: 'Hiragana', japanese: 'あ' },
  { key: 'katakana', label: 'Katakana', japanese: 'ア' },
  { key: 'palavras', label: 'Palavras', japanese: '言' },
  { key: 'outros', label: 'Outros conteúdos', japanese: '学' },
] as const;
type Tab = typeof tabs[number]['key'];
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function SilabarioModal({ isOpen, onClose, seenCharacters, allWords, completedModuleIds = [] }: SilabarioModalProps) {
  const [tab, setTab] = useState<Tab>('hiragana');
  const [query, setQuery] = useState('');
  const [onlyLearned, setOnlyLearned] = useState(false);
  const [selected, setSelected] = useState<SyllableCell | null>(null);
  const [audioError, setAudioError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const seen = new Set(seenCharacters);
  const { words: vocabulary, learnedKana } = syllabaryVocabulary(allWords, completedModuleIds);
  const learnedWordCount = vocabulary.filter((word) => learnedKana.has(word.kana)).length;
  const search = normalize(query.trim());
  const matches = (...values: string[]) => values.some((value) => normalize(value).includes(search));
  const kanaSections = sections.map((section) => ({ ...section, rows: section.rows.map((row) => ({
    ...row, cells: row.cells.map((cell) => cell && ({ ...cell, kana: tab === 'katakana' ? toKatakana(cell.kana) : cell.kana })),
  })) }));
  const kanaCells = kanaSections.flatMap((section) => section.rows.flatMap((row) => row.cells)).filter((cell): cell is SyllableCell => !!cell);
  const learnedCount = kanaCells.filter((cell) => seen.has(cell.kana)).length;
  const filteredWords = vocabulary.filter((word) => (!onlyLearned || learnedKana.has(word.kana)) && matches(word.kana, word.romaji, word.meaning));
  const visibleKana = kanaCells.filter((cell) => (!onlyLearned || seen.has(cell.kana)) && matches(cell.kana, cell.romaji));

  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    dialog?.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
      window.speechSynthesis?.cancel();
      previousFocus?.focus();
    };
  }, [isOpen]);

  function play(cell: SyllableCell) {
    setSelected(cell);
    setAudioError(playJapaneseText(cell.kana) ? '' : 'A pronúncia não está disponível neste navegador.');
  }

  if (!isOpen) return null;
  return createPortal(
    <dialog ref={dialogRef} className="syllabary-dialog" aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); } }}>
      <div className="syllabary-window">
        <header className="syllabary-header">
          <div><p className="syllabary-eyebrow">SEU GUIA DE CONSULTA</p>
            <h2 id={titleId}><span lang="ja">五十音表</span><span className="syllabary-title-translation">Silabário</span></h2>
            <p id={descriptionId}>Cada descoberta da sua jornada, guardada aqui.</p>
          </div>
          <button type="button" className="syllabary-close" aria-label="Fechar janela" onClick={onClose}><X size={20} /></button>
        </header>
        <nav className="syllabary-tabs" aria-label="Conteúdos da consulta">
          {tabs.map((item) => <button key={item.key} type="button" aria-pressed={tab === item.key}
            onClick={() => { setTab(item.key); setSelected(null); setAudioError(''); }}>
            <span lang="ja">{item.japanese}</span>{item.label}
            {item.key === 'palavras' && <small>{learnedWordCount}</small>}
          </button>)}
        </nav>
        {tab !== 'outros' && <div className="syllabary-toolbar">
          <label className="syllabary-search"><Search size={16} /><input aria-label="Buscar na consulta" placeholder="Buscar kana, romaji ou tradução…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <label className="syllabary-filter"><input type="checkbox" checked={onlyLearned} onChange={(event) => setOnlyLearned(event.target.checked)} />Só aprendidos</label>
        </div>}
        <div className="syllabary-body">
          {tab === 'outros' ? <div className="syllabary-empty"><BookOpen size={32} /><h3>Sua coleção continua crescendo</h3><p>Kanji, expressões e gramática terão seu lugar aqui quando entrarem na jornada.</p><span>Conteúdos futuros</span></div> : <>
            <div className="syllabary-summary"><div><h3>{tab === 'palavras' ? 'Seu vocabulário' : tab === 'hiragana' ? 'Hiragana' : 'Katakana'}</h3><p>{tab === 'palavras' ? `${learnedWordCount} de ${vocabulary.length} palavras aprendidas` : `${learnedCount} de ${kanaCells.length} formas aprendidas · toque para ouvir`}</p></div><span className="syllabary-legend"><Check size={12} />Aprendido</span></div>
            {tab === 'palavras' ? <div className="syllabary-words">{filteredWords.map((word) => <button type="button" key={word.kana} className={`syllabary-word ${learnedKana.has(word.kana) ? 'is-learned' : ''} ${selected?.kana === word.kana ? 'is-selected' : ''}`}
              aria-label={`Ouvir ${word.kana}, ${word.meaning}${learnedKana.has(word.kana) ? ', aprendido' : ', a aprender'}`} onPointerEnter={() => preloadJapaneseText(word.kana)} onClick={() => play({ kana: word.kana, romaji: word.romaji })}>
              <span className="syllabary-word-top"><span lang="ja">{word.kana}</span>{learnedKana.has(word.kana) ? <Check size={14} /> : <Volume2 size={14} />}</span>
              <span className="syllabary-romaji">{word.romaji}</span><span className="syllabary-meaning">{word.meaning}</span>
            </button>)}</div> : kanaSections.map((section) => {
              const hasResults = section.rows.some((row) => row.cells.some((cell) => cell && (!onlyLearned || seen.has(cell.kana)) && matches(cell.kana, cell.romaji)));
              if (!hasResults) return null;
              return <section className="syllabary-section" key={section.title}><h4>{section.title}<span lang="ja">{section.japanese}</span></h4>
                <div className="syllabary-kana-grid">{section.rows.flatMap((row) => row.cells.map((cell, index) => {
                  if (!cell || (onlyLearned && !seen.has(cell.kana)) || !matches(cell.kana, cell.romaji)) return !search && !onlyLearned ? <span key={`${row.name}-${index}`} aria-hidden="true" /> : null;
                  return <button type="button" key={cell.kana} className={`syllabary-kana ${seen.has(cell.kana) ? 'is-learned' : ''} ${selected?.kana === cell.kana ? 'is-selected' : ''}`}
                    aria-label={`Ouvir ${cell.kana} (${cell.romaji}), ${seen.has(cell.kana) ? 'aprendido' : 'a aprender'}`} onPointerEnter={() => preloadJapaneseText(cell.kana)} onClick={() => play(cell)}>
                    {seen.has(cell.kana) && <Check className="syllabary-check" size={11} />}<span lang="ja">{cell.kana}</span><small>{cell.romaji}</small>
                  </button>;
                }))}</div></section>;
            })}
            {(tab === 'palavras' ? filteredWords.length === 0 : visibleKana.length === 0) && <div className="syllabary-empty"><Search size={26} /><h3>{onlyLearned && !search ? 'Suas descobertas aparecerão aqui' : 'Nenhum resultado encontrado'}</h3><p>{onlyLearned && !search ? 'Conclua as etapas de aprendizado para marcar seu progresso.' : 'Tente outro termo ou desative o filtro de aprendidos.'}</p></div>}
          </>}
        </div>
        <footer className="syllabary-footer"><span role="status" aria-live="polite"><Volume2 size={15} />{audioError || (selected ? `${selected.kana} · ${selected.romaji}` : 'Selecione um kana ou uma palavra para ouvir')}</span><span className="syllabary-escape">Esc para fechar</span></footer>
      </div>
    </dialog>, document.body,
  );
}

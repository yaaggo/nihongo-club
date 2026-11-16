'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Character } from '@/types';
import {
  ChevronLeft,
  ChevronRight,
  Volume2,
  BookOpen,
  Lightbulb,
  Pencil,
  Send,
  Check,
  Loader2,
} from 'lucide-react';
import { playJapaneseText } from '@/lib/audio/speech';
import { usePreloadJapanese } from '@/lib/audio/use-preload-japanese';
import { pressToPlay } from '@/lib/audio/press-to-play';
import { getCharacterExamples } from '@/lib/content/examples';
import './LearnFlashcards.css';
import { FocusCounter, FocusScreen } from '@/components/ui/FocusScreen';
import { ActivityCelebration } from '@/components/completion/ActivityCelebration';
import type { ActivityCompletion } from '@/lib/journey/completion';
import { DAKUTEN_GROUPS, dakutenGroup, type DakutenGroupId } from '@/lib/journey/dakuten';
import { DakutenPractice } from './DakutenPractice';

interface LearnFlashcardsProps {
  characters: Character[];
  moduleTitle: string;
  stageSlug: string;
  moduleId: string;
  initialMnemonics?: Record<string, string>;
  isAdmin?: boolean;
  dakutenGroupId?: DakutenGroupId;
}

export function LearnFlashcards({
  characters,
  moduleTitle,
  stageSlug,
  moduleId,
  initialMnemonics = {},
  isAdmin = false,
  dakutenGroupId,
}: LearnFlashcardsProps) {
  const journeyHref = `/stage/${stageSlug}/module/${moduleId}`;
  const group = dakutenGroupId ? dakutenGroup(dakutenGroupId) : undefined;
  const groupListHref = `/stage/${stageSlug}?dakuten=1#dakuten-modulo`;
  const reported = useRef(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [practicing, setPracticing] = useState(false);
  const [allGroupsDone, setAllGroupsDone] = useState(false);
  const [completionReceipt, setCompletionReceipt] = useState<ActivityCompletion | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Mnemônicas personalizadas do usuário
  const [mnemonics, setMnemonics] = useState<Record<string, string>>(initialMnemonics);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [contentToast, setContentToast] = useState<string | null>(null);

  const [showSuggestion, setShowSuggestion] = useState(false);

  const current = characters[currentIndex];
  const examples = current ? getCharacterExamples(current) : [];
  // Som do caractere, dos exemplos e do próximo caractere já baixados antes do toque.
  usePreloadJapanese([current?.japanese_character, ...examples.map((example) => example.kana), characters[currentIndex + 1]?.japanese_character]);
  const currentCustomMnemonic = current ? mnemonics[current.id] ?? '' : '';
  const activeMeaning = current ? group ? current.pronunciation : `Representa o som "${current.romaji}".` : '';
  const customPrompt = 'Como você acha que se parece?';

  // Toca o áudio sob demanda (estritamente sem autoplay)
  function handlePlayAudio() {
    if (!current) return;
    setIsPlayingAudio(true);
    playJapaneseText(current.japanese_character);
    setTimeout(() => setIsPlayingAudio(false), 900);
  }

  const saveCompletion = useCallback(async (answers?: string[]) => {
    if (reported.current) return;
    reported.current = true;
    try {
        const res = await fetch(group ? `/api/modules/${moduleId}/dakuten-group` : `/api/modules/${moduleId}/steps/learn/complete`, group
          ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ group: group.id, answers }) }
          : { method: 'POST' });
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Não foi possível salvar seu progresso.');
        const data = await res.json?.();
        setCompletionReceipt(data?.completion ?? null);
        setAllGroupsDone(data?.allDone === true);
        setCompleted(true);
    } finally { reported.current = false; }
  }, [moduleId, group]);

  const handleNext = useCallback(async () => {
    setShowSuggestion(false);
    setSaveStatus('idle');
    if (currentIndex < characters.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else if (group) {
      setPracticing(true);
    } else {
      try { await saveCompletion(); }
      catch (error) { setContentToast(error instanceof Error ? error.message : 'Não foi possível salvar seu progresso.'); }
    }
  }, [currentIndex, characters.length, group, saveCompletion]);

  const handlePrev = useCallback(() => {
    setShowSuggestion(false);
    setSaveStatus('idle');
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  }, [currentIndex, setShowSuggestion, setSaveStatus]);

  // Suporte a navegação por teclado (Seta esquerda / Seta direita)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (completed || practicing) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrev, completed, practicing]);

  async function persistMnemonic(charId: string, text: string) {
    setSaveStatus('saving');
    try {
      const res = await fetch(`/api/characters/${charId}/mnemonic`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mnemonic: text }),
      });
      if (res.ok) {
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 2500);
      } else {
        setSaveStatus('idle');
      }
    } catch {
      setSaveStatus('idle');
    }
  }

  function handleMnemonicChange(text: string) {
    if (!current) return;
    setMnemonics((prev) => ({ ...prev, [current.id]: text }));
  }

  function handleSaveMnemonic() {
    if (!current) return;
    persistMnemonic(current.id, currentCustomMnemonic);
  }

  function handleUseSuggestion() {
    if (!current?.mnemonic) return;
    handleMnemonicChange(current.mnemonic);
    persistMnemonic(current.id, current.mnemonic);
    setShowSuggestion(false);
  }

  if (completed) {
    if (group && !allGroupsDone) {
      const next = DAKUTEN_GROUPS[DAKUTEN_GROUPS.findIndex(item => item.id === group.id) + 1];
      return <section className="dakuten-group-completed" aria-labelledby="dakuten-group-completed-title">
        <span className="dakuten-group-completed-icon"><Check size={28}/></span>
        <p lang="ja">学習完了</p><h1 id="dakuten-group-completed-title">{group.title} estudada!</h1>
        <p>Seu progresso neste subtópico foi salvo. Continue com a próxima família de sons.</p>
        <div><Link href={groupListHref}>Ver subtópicos</Link>{next && <Link href={`/stage/${stageSlug}/learn/${moduleId}?grupo=${next.id}`}>Próximo: {next.title}<ChevronRight size={17}/></Link>}</div>
      </section>;
    }
    return <ActivityCelebration completion={completionReceipt} activityTitle={`Estudo de ${moduleTitle}`} title="Estudo concluído!"
      character={characters[0]?.japanese_character} journeyHref={journeyHref}/>;
  }

  if (practicing && group) return <DakutenPractice groupId={group.id} backHref={groupListHref} onComplete={saveCompletion}/>;

  if (!current) return <p className="text-center p-10">Este módulo ainda não tem caracteres.</p>;
  const categoryName = stageSlug.toLowerCase() === 'katakana' ? 'Katakana' : 'Hiragana';

  return (
    <FocusScreen backHref={group ? groupListHref : journeyHref} backLabel={group ? 'Voltar aos subtópicos' : 'Voltar para o módulo'} value={currentIndex + 1} max={characters.length} progressLabel="Progresso dos caracteres"
      right={<>{isAdmin && <Link href={`/admin?module=${moduleId}`} className="learn-edit" aria-label="Editar conteúdo no painel" title="Editar conteúdo no painel"><Pencil size={16}/></Link>}<FocusCounter current={currentIndex + 1} total={characters.length} /></>}>
    <div className="learn-page">
      {contentToast && <p role="status" className="learn-toast">{contentToast}</p>}
      <header className="learn-heading">
        <p>{group ? `${group.title} · ${categoryName}` : categoryName}</p>
        <h1><span lang="ja">{current.japanese_character}</span><span> - {current.romaji}</span></h1>
      </header>
      <div className="learn-canvas">
        <div className="learn-cards">
          <button type="button" onClick={handlePrev} disabled={currentIndex === 0} aria-label="Caractere anterior" title="Caractere anterior (Seta esquerda)" className={`learn-sideArrow learn-previous`}><ChevronLeft/></button>
          <section className={`learn-glass learn-character`} aria-label={`Caractere ${current.japanese_character}`}>
            <svg className="learn-blossoms" viewBox="0 0 340 360" fill="none" aria-hidden="true">
              <defs><g id="learn-blossom"><ellipse cy="-6" rx="4" ry="7"/><ellipse cy="-6" rx="4" ry="7" transform="rotate(72)"/><ellipse cy="-6" rx="4" ry="7" transform="rotate(144)"/><ellipse cy="-6" rx="4" ry="7" transform="rotate(216)"/><ellipse cy="-6" rx="4" ry="7" transform="rotate(288)"/></g></defs>
              <path d="M-15 340Q80 287 127 199Q190 102 320 22M30 300Q20 250 35 214M82 260Q135 276 172 251M158 158Q139 103 166 61M210 95Q264 123 303 99M269 48Q267 16 290-8" stroke="currentColor" strokeWidth="3"/>
              {[[12,311],[43,284],[27,239],[73,269],[110,220],[143,251],[157,155],[159,99],[174,68],[211,103],[250,107],[288,101],[264,49],[298,23],[326,11]].map(([x,y],i) => <use key={i} href="#learn-blossom" x={x} y={y} fill="currentColor" transform={`rotate(${i * 29} ${x} ${y})`}/>)}
            </svg>
            <div className="learn-glyph" lang="ja" data-long={[...current.japanese_character].length > 1 ? 'true' : undefined}>{current.japanese_character}</div>
            <p className="learn-romaji">({current.romaji})</p>
          </section>
          <div className="learn-details">
            <button type="button" {...pressToPlay(handlePlayAudio)} title={current.pronunciation} className={`learn-glass learn-audio`} aria-label="Ouvir pronúncia">
              <span className={`learn-speaker ${isPlayingAudio ? 'learn-playing' : ''}`}><Volume2/></span><span>Ouvir pronúncia</span>
              <span className="learn-waves" aria-hidden="true">{Array.from({length: 5}, (_,i) => <i key={i} style={{animationDelay: `${i * .09}s`, height: `${8 + (i % 3) * 6}px`}} className={isPlayingAudio ? 'learn-waveActive' : undefined}/>)}</span>
            </button>
            <section className={`learn-glass learn-meaning`} title={current.pronunciation}>
              <h2><BookOpen/>Significado</h2>
              <p><span className="learn-petal" aria-hidden="true">❧</span>{activeMeaning}</p>
            </section>
            <section className={`learn-glass learn-examples`}>
              <h2><Lightbulb/>Exemplos</h2>
              <div className="learn-exampleGrid">{examples.length ? examples.map((example) => <button type="button" key={`${example.kana}-${example.romaji}`} {...pressToPlay(() => playJapaneseText(example.kana))} title={`Ouvir exemplo "${example.kana}"`}>
                <span lang="ja">{example.kana}</span><span>({example.romaji})</span><span>{example.meaning}</span>
              </button>) : <p className="learn-example-empty">Exemplos de palavras ainda não disponíveis.</p>}</div>
            </section>
          </div>
          <button type="button" onClick={handleNext} aria-label={currentIndex === characters.length - 1 ? group ? 'Ir para a prática' : 'Concluir estudo' : 'Próximo caractere'} title="Próximo caractere (Seta direita)" className={`learn-sideArrow learn-next`}><ChevronRight/></button>
        </div>
        <div className="learn-mobileNav">
          <button type="button" onClick={handlePrev} disabled={currentIndex === 0}><ChevronLeft size={18}/>Anterior</button>
          <button type="button" onClick={handleNext}>{currentIndex === characters.length - 1 ? group ? 'Praticar' : 'Concluir' : 'Próximo'}<ChevronRight size={18}/></button>
        </div>
        <section className={`learn-glass learn-mnemonic`}>
          <div className="learn-mnemonicHeading">
            <label htmlFor={`mnemonic-${current.id}`}><Pencil/>{customPrompt}</label>
            {saveStatus === 'saved' && <span role="status"><Check size={14}/>Salvo na sua conta</span>}
            {saveStatus === 'saving' && <span role="status"><Loader2 size={14} className="animate-spin"/>Salvando...</span>}
          </div>
          <div className="learn-inputRow">
            <div className="learn-inputGuide">
              <input type="text" id={`mnemonic-${current.id}`} aria-label="Com o que se parece para você?" value={currentCustomMnemonic} onChange={(e) => handleMnemonicChange(e.target.value)} onKeyDown={(e) => {if(e.key === 'Enter'){e.preventDefault();handleSaveMnemonic();}}}/>
            </div>
            <button type="button" onClick={handleSaveMnemonic} disabled={saveStatus === 'saving'} aria-label="Enviar" className="learn-send">{saveStatus === 'saving' ? <Loader2 className="animate-spin"/> : <Send/>}<span>Enviar</span></button>
          </div>
          {current.mnemonic && <details className="learn-suggestion" open={showSuggestion}>
            <summary title="Precisa de ideia? Ver sugestão" onClick={(e) => {e.preventDefault();setShowSuggestion((v) => !v);}}><Lightbulb size={14}/><span className="learn-suggestionLabel">{showSuggestion ? 'Ocultar sugestão clássica' : 'Precisa de ideia? Ver sugestão'}</span></summary>
            <div><p>“{current.mnemonic}”</p><button type="button" onClick={handleUseSuggestion}>Usar sugestão</button></div>
          </details>}
        </section>
      </div>
    </div>
    </FocusScreen>
  );
}

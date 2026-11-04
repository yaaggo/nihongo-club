'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Character } from '@/types';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Volume2,
  BookOpen,
  Lightbulb,
  Pencil,
  Send,
  Check,
  CheckCircle2,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import { playJapaneseText } from '@/lib/audio/speech';
import { getCharacterExamples } from '@/lib/content/examples';
import './LearnFlashcards.css';
import { ActivityHeader } from '@/components/ui/ActivityHeader';

interface LearnFlashcardsProps {
  characters: Character[];
  moduleTitle: string;
  stageSlug: string;
  moduleId: string;
  initialMnemonics?: Record<string, string>;
  isAdmin?: boolean;
}

export function LearnFlashcards({
  characters,
  moduleTitle,
  stageSlug,
  moduleId,
  initialMnemonics = {},
  isAdmin = false,
}: LearnFlashcardsProps) {
  const journeyHref = `/stage/${stageSlug}/module/${moduleId}`;
  const reported = useRef(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  // Mnemônicas personalizadas do usuário
  const [mnemonics, setMnemonics] = useState<Record<string, string>>(initialMnemonics);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [contentToast, setContentToast] = useState<string | null>(null);

  const [showSuggestion, setShowSuggestion] = useState(false);

  const current = characters[currentIndex];
  const examples = current ? getCharacterExamples(current) : [];
  const currentCustomMnemonic = current ? mnemonics[current.id] ?? '' : '';
  const activeMeaning = current ? `Representa o som "${current.romaji}".` : '';
  const customPrompt = 'Como você acha que se parece?';

  // Toca o áudio sob demanda (estritamente sem autoplay)
  function handlePlayAudio() {
    if (!current) return;
    setIsPlayingAudio(true);
    playJapaneseText(current.japanese_character);
    setTimeout(() => setIsPlayingAudio(false), 900);
  }

  const handleNext = useCallback(async () => {
    setShowSuggestion(false);
    setSaveStatus('idle');
    if (currentIndex < characters.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      if (reported.current) return;
      reported.current = true;
      try {
        const res = await fetch(`/api/modules/${moduleId}/steps/learn/complete`, { method: 'POST' });
        if (!res.ok) throw new Error('Não foi possível salvar seu progresso. Tente concluir novamente.');
        setCompleted(true);
      } catch {
        setContentToast('Não foi possível salvar seu progresso. Tente concluir novamente.');
      } finally { reported.current = false; }

    }
  }, [currentIndex, characters.length, moduleId, setShowSuggestion, setSaveStatus]);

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
  }, [handleNext, handlePrev]);

  function handleReset() {
    setCurrentIndex(0);
    setCompleted(false);
  }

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
    return (
      <div className="max-w-md mx-auto text-center py-12 px-4 animate-fade">
        <div className="w-16 h-16 rounded-2xl bg-[rgba(18,18,20,0.85)] border border-white/10 text-[#6F9B80] flex items-center justify-center mx-auto mb-6 shadow-2xl backdrop-blur-md">
          <CheckCircle2 className="w-8 h-8 text-[#EF4444]" />
        </div>
        <div className="font-serif text-xs text-[#EF4444] uppercase tracking-widest mb-1 font-semibold">
          完了 • CONCLUÍDO
        </div>
        <h2 className="text-2xl font-bold text-white mb-2 tracking-tight">
          Estudo Concluído
        </h2>
        <p className="text-sm text-[#9CA3AF] mb-8 leading-relaxed">
          Você passou pelos caracteres de {moduleTitle}. Suas associações mentais foram salvas e ajudarão na sua retenção!
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={handleReset}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#9CA3AF]" />
            Rever Caracteres
          </button>
          <Link
            href={journeyHref}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-b from-[#EF4444] to-[#C23439] hover:brightness-110 active:scale-95 text-xs font-semibold text-white transition-all shadow-[0_0_16px_rgba(239,68,68,0.4)]"
          >
            Voltar à jornada
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  if (!current) return <p className="text-center p-10">Este módulo ainda não tem caracteres.</p>;
  const categoryName = stageSlug.toLowerCase() === 'katakana' ? 'Katakana' : 'Hiragana';

  return (
    <div className="learn-page">
      <ActivityHeader backHref={journeyHref} value={currentIndex + 1} max={characters.length} progressLabel="Progresso dos caracteres" actions={isAdmin ? <Link href={`/admin?module=${moduleId}`} className="learn-edit" aria-label="Editar conteúdo no painel" title="Editar conteúdo no painel"><Pencil size={16}/></Link> : undefined}/>
      {contentToast && <p role="status" className="learn-toast">{contentToast}</p>}
      <header className="learn-heading">
        <p>{categoryName}</p>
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
            <div className="learn-glyph" lang="ja">{current.japanese_character}</div>
            <p className="learn-romaji">({current.romaji})</p>
          </section>
          <div className="learn-details">
            <button type="button" onClick={handlePlayAudio} title={current.pronunciation} className={`learn-glass learn-audio`} aria-label="Ouvir pronúncia">
              <span className={`learn-speaker ${isPlayingAudio ? 'learn-playing' : ''}`}><Volume2/></span><span>Ouvir pronúncia</span>
              <span className="learn-waves" aria-hidden="true">{Array.from({length: 5}, (_,i) => <i key={i} style={{animationDelay: `${i * .09}s`, height: `${8 + (i % 3) * 6}px`}} className={isPlayingAudio ? 'learn-waveActive' : undefined}/>)}</span>
            </button>
            <section className={`learn-glass learn-meaning`} title={current.pronunciation}>
              <h2><BookOpen/>Significado</h2>
              <p><span className="learn-petal" aria-hidden="true">❧</span>{activeMeaning}</p>
            </section>
            <section className={`learn-glass learn-examples`}>
              <h2><Lightbulb/>Exemplos</h2>
              <div className="learn-exampleGrid">{examples.map((example) => <button type="button" key={example.kana} onClick={() => playJapaneseText(example.kana)} title={`Ouvir exemplo "${example.kana}"`}>
                <span lang="ja">{example.kana}</span><span>({example.romaji})</span><span>{example.meaning}</span>
              </button>)}</div>
            </section>
          </div>
          <button type="button" onClick={handleNext} aria-label={currentIndex === characters.length - 1 ? 'Concluir estudo' : 'Próximo caractere'} title="Próximo caractere (Seta direita)" className={`learn-sideArrow learn-next`}><ChevronRight/></button>
        </div>
        <div className="learn-mobileNav">
          <button type="button" onClick={handlePrev} disabled={currentIndex === 0}><ChevronLeft size={18}/>Anterior</button>
          <button type="button" onClick={handleNext}>{currentIndex === characters.length - 1 ? 'Concluir' : 'Próximo'}<ChevronRight size={18}/></button>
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
  );
}

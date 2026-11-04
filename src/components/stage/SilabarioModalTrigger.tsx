'use client';

import { useState } from 'react';
import type { Word } from '@/types';
import { SilabarioModal } from './SilabarioModal';
import './Silabario.css';

interface SilabarioModalTriggerProps {
  seenCharacters: string[];
  allWords: Word[];
  completedModuleIds?: string[];
  className?: string;
}

export function SilabarioModalTrigger({ seenCharacters, allWords, completedModuleIds = [], className = '' }: SilabarioModalTriggerProps) {
  const [isOpen, setIsOpen] = useState(false);
  return <>
    <button type="button" className={`syllabary-trigger ${className}`} onClick={() => setIsOpen(true)}
      aria-label="Abrir silabário" aria-haspopup="dialog" aria-expanded={isOpen}>
      <span className="syllabary-butterfly" aria-hidden="true">
        <span className="syllabary-wing syllabary-wing-left" />
        <span className="syllabary-wing syllabary-wing-right" />
      </span>
      <span className="syllabary-trigger-label" aria-hidden="true">
        <span lang="ja" className="syllabary-label-japanese">五十音表</span>
        <span lang="pt-BR" className="syllabary-label-portuguese">Silabário</span>
      </span>
    </button>
    {isOpen && <SilabarioModal isOpen onClose={() => setIsOpen(false)} seenCharacters={seenCharacters}
      allWords={allWords} completedModuleIds={completedModuleIds} />}
  </>;
}

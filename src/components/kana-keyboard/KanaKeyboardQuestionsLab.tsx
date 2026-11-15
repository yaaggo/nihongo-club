'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { QuestionStage } from '@/components/exercises/QuestionStage';
import { FocusCounter, FocusScreen } from '@/components/ui/FocusScreen';
import { hashAnswer } from '@/lib/exercises/answers';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { getKanaKeyboardEnabled, setKanaKeyboardEnabled, subscribeKanaKeyboard } from '@/lib/exercises/kana-keyboard-settings';
import { HIRAGANA_BASIC_ROWS, HIRAGANA_DAKUTEN_ROWS, HIRAGANA_YOON_ROWS } from '@/lib/content/syllabary';

/**
 * Teste do teclado de kana dentro da tela de pergunta real (QuestionStage + moldura de foco), sem precisar
 * avançar na jornada: cada predefinição usa os kana que o módulo correspondente libera.
 */

const kanaOf = (rows: { cells: ({ kana: string } | null)[] }[]) => rows.flatMap(row => row.cells.flatMap(cell => (cell ? [cell.kana] : [])));
const BASIC = kanaOf(HIRAGANA_BASIC_ROWS.slice(0, 11));
const DAKUTEN = kanaOf(HIRAGANA_DAKUTEN_ROWS);
const YOON = HIRAGANA_YOON_ROWS.flatMap(row => row.cells.map(cell => cell.kana));
const rows = (...index: number[]) => kanaOf(index.map(i => HIRAGANA_BASIC_ROWS[i]));

interface Sample { answer: string; romaji: string }
interface Preset { id: string; label: string; units: string[]; samples: Sample[]; /** Sem a lista de kana, a questão usa a grade antiga (frases). */ keyboard: boolean }

const PRESETS: Preset[] = [
  { id: 'vogais', label: 'Vogais', units: rows(0), keyboard: true, samples: [{ answer: 'あおい', romaji: 'aoi' }, { answer: 'いえ', romaji: 'ie' }, { answer: 'うえ', romaji: 'ue' }] },
  { id: 'k', label: 'Até a Linha K', units: rows(0, 1), keyboard: true, samples: [{ answer: 'あかい', romaji: 'akai' }, { answer: 'かお', romaji: 'kao' }, { answer: 'こえ', romaji: 'koe' }] },
  { id: 't', label: 'Até a Linha T', units: rows(0, 1, 2, 3), keyboard: true, samples: [{ answer: 'あさ', romaji: 'asa' }, { answer: 'たかい', romaji: 'takai' }, { answer: 'すき', romaji: 'suki' }] },
  { id: 'semn', label: 'Linha W sem o ん', units: BASIC.filter(kana => kana !== 'ん'), keyboard: true, samples: [{ answer: 'わたし', romaji: 'watashi' }, { answer: 'さかな', romaji: 'sakana' }] },
  { id: 'basico', label: 'Hiragana básico', units: BASIC, keyboard: true, samples: [{ answer: 'わたし', romaji: 'watashi' }, { answer: 'さかな', romaji: 'sakana' }, { answer: 'ほん', romaji: 'hon' }] },
  { id: 'dakuten', label: 'Com dakuten', units: [...BASIC, ...DAKUTEN], keyboard: true, samples: [{ answer: 'がくせい', romaji: 'gakusei' }, { answer: 'ばなな', romaji: 'banana' }, { answer: 'ぱん', romaji: 'pan' }] },
  { id: 'combos', label: 'Combinações e っ', units: [...BASIC, ...DAKUTEN, ...YOON, 'っ'], keyboard: true, samples: [{ answer: 'がっこう', romaji: 'gakkou' }, { answer: 'きょう', romaji: 'kyou' }, { answer: 'しゃしん', romaji: 'shashin' }] },
  { id: 'frase', label: 'Frase (continua na grade)', units: ['わたし', 'は', 'がくせい', 'です', 'いきます', 'たべます'], keyboard: false, samples: [{ answer: 'わたしはがくせいです', romaji: 'watashi wa gakusei desu' }] },
];

function build(preset: Preset, index: number): ClientQuestion {
  const sample = preset.samples[index % preset.samples.length];
  return {
    id: `${preset.id}-${index}`,
    kind: 'romaji-tiles-chars',
    format: 'tiles',
    type: 'romaji_to_char',
    prompt: sample.romaji,
    promptSubtext: preset.keyboard ? 'Toque nos hiraganas na ordem certa' : 'Monte a frase em japonês',
    options: preset.units,
    ...(preset.keyboard ? { keyboard: preset.units } : {}),
    acceptedHashes: [hashAnswer(sample.answer, 'tiles')],
  };
}

export function KanaKeyboardQuestionsLab() {
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<{ value: string; isCorrect: boolean } | null>(null);
  const enabled = useSyncExternalStore(subscribeKanaKeyboard, getKanaKeyboardEnabled, () => true);
  const preset = PRESETS.find(item => item.id === presetId)!;
  const question = build(preset, index);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => { setResult(null); setIndex(i => i + 1); }, result.isCorrect ? 900 : 1600);
    return () => clearTimeout(timer);
  }, [result]);

  return (
    <FocusScreen
      backHref="/kana-keyboard-lab"
      backLabel="Voltar ao laboratório"
      value={index}
      max={Math.max(index + 1, 8)}
      progressLabel="Progresso do teste"
      center={
        <select
          aria-label="Módulo simulado"
          value={presetId}
          onChange={event => { setPresetId(event.target.value); setIndex(0); setResult(null); }}
          className="max-w-[170px] rounded-lg bg-white/[0.08] px-2 py-1.5 text-[13px] text-white"
        >
          {PRESETS.map(item => <option key={item.id} value={item.id} className="text-black">{item.label}</option>)}
        </select>
      }
      right={<FocusCounter current={index + 1} total={Math.max(index + 1, 8)} />}
    >
      <QuestionStage
        key={question.id}
        question={question}
        srTitle="Teste do teclado de kana"
        highlight={result}
        between={
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setKanaKeyboardEnabled(!enabled)}
              aria-pressed={enabled}
              className="rounded-full bg-white/[0.08] px-3 py-1 text-[12px] text-[#b8b2b6] hover:bg-white/[0.14] hover:text-white"
            >
              {enabled ? 'Teclado ligado (tocar para voltar à grade)' : 'Grade antiga (tocar para ligar o teclado)'}
            </button>
          </div>
        }
        disabled={!!result}
        onAnswer={value => setResult({ value, isCorrect: question.acceptedHashes!.includes(hashAnswer(value, 'tiles')) })}
      />
    </FocusScreen>
  );
}

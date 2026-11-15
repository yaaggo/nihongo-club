import { HIRAGANA_BASIC_ROWS } from '@/lib/content/syllabary';

/** Um kana que pode sair do leque de uma tecla. */
export interface KanaChoice {
  char: string;
  romaji: string;
}

export interface KanaRow {
  id: string;
  /** Kana mostrado na tecla (o primeiro da linha). */
  face: string;
  choices: KanaChoice[];
}

/** Linhas do teclado: as dez linhas básicas, com o ん junto da linha W (わ を ん). Vem do conteúdo do curso. */
export const KANA_ROWS: KanaRow[] = (() => {
  const toChoices = (index: number): KanaChoice[] =>
    HIRAGANA_BASIC_ROWS[index].cells.flatMap(cell => (cell ? [{ char: cell.kana, romaji: cell.romaji }] : []));
  const ids = ['a', 'k', 's', 't', 'n', 'h', 'm', 'y', 'r', 'w'];
  return ids.map((id, index) => {
    // O ン está na linha "Nasal Especial" (índice 10): entra no fim da linha W.
    const choices = id === 'w' ? [...toChoices(index), ...toChoices(10)] : toChoices(index);
    return { id, face: choices[0].char, choices };
  });
})();

export type KeyKind = 'row' | 'dakuten' | 'small' | 'back';

export interface KeySpec {
  id: string;
  kind: KeyKind;
  /** Texto da tecla (o ícone de apagar é desenhado à parte). */
  face: string;
  col: number;
  row: number;
  colSpan?: number;
  rowSpan?: number;
}

/**
 * Grade de 4 colunas × 4 linhas:
 *   あ か さ ゛゜
 *   た な は 小
 *   ま や ら ⌫
 *   わ(larga) ⌫
 */
export const KEYS: KeySpec[] = [
  { id: 'a', kind: 'row', face: 'あ', col: 1, row: 1 },
  { id: 'k', kind: 'row', face: 'か', col: 2, row: 1 },
  { id: 's', kind: 'row', face: 'さ', col: 3, row: 1 },
  { id: 'dakuten', kind: 'dakuten', face: '゛゜', col: 4, row: 1 },
  { id: 't', kind: 'row', face: 'た', col: 1, row: 2 },
  { id: 'n', kind: 'row', face: 'な', col: 2, row: 2 },
  { id: 'h', kind: 'row', face: 'は', col: 3, row: 2 },
  { id: 'small', kind: 'small', face: '小', col: 4, row: 2 },
  { id: 'm', kind: 'row', face: 'ま', col: 1, row: 3 },
  { id: 'y', kind: 'row', face: 'や', col: 2, row: 3 },
  { id: 'r', kind: 'row', face: 'ら', col: 3, row: 3 },
  { id: 'back', kind: 'back', face: '', col: 4, row: 3, rowSpan: 2 },
  { id: 'w', kind: 'row', face: 'わ', col: 1, row: 4, colSpan: 3 },
];

/** Kana de uma linha que o aluno já aprendeu (sem `learned`, todos valem). */
export function visibleChoices(row: KanaRow, learned?: readonly string[]): KanaChoice[] {
  if (!learned) return row.choices;
  const set = new Set(learned);
  return row.choices.filter(choice => set.has(choice.char));
}

/** Texto do tooltip de cada tecla, em português. */
export function keyLabel(key: KeySpec, learned?: readonly string[]): string {
  if (key.kind === 'back') return 'Apagar';
  if (key.kind === 'dakuten') return 'Dakuten ゛゜';
  if (key.kind === 'small') return 'Pequeno っ ゃ';
  const row = KANA_ROWS.find(item => item.id === key.id)!;
  const shown = visibleChoices(row, learned);
  return shown.map(choice => choice.romaji).join(' · ') || row.face;
}

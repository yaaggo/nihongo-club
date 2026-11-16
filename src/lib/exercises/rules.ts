import type { Character, Word } from '@/types';
import type { RuleDefinition, SentenceItem } from '@/lib/content/regras';
import { QUESTION_DIFFICULTY, difficultyAt, type DifficultyLevel, type QuestionKind } from './difficulty';
import { buildQuestionFor, type GeneratedQuestion } from './generator';

/**
 * Questões dos módulos de regra de leitura (Vogais longas, Partículas, っ pequeno).
 * Usam os mesmos formatos e a mesma tela padrão (QuestionStage) dos demais exercícios: escolha, peças, áudio e digitação.
 */
const shuffle = <T,>(items: T[]): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
};

/** Grafia errada de uma frase: as partículas escritas como soam (は→わ, へ→え, を→お). */
export function phoneticSpelling(sentence: SentenceItem): string {
  const sound: Record<string, string> = { 'は': 'わ', 'へ': 'え', 'を': 'お' };
  let index = 0;
  // Reconstrói a frase a partir das partes, trocando só as partes que são partículas.
  return sentence.japanese.replace(/[^\s。、]+/g, (chunk) => {
    let out = '';
    let rest = chunk;
    while (rest && index < sentence.chunks.length) {
      const part = sentence.chunks[index];
      if (!rest.startsWith(part)) break;
      out += sound[part] ?? part;
      rest = rest.slice(part.length);
      index++;
    }
    return out + rest;
  });
}

const PARTICLES = ['は', 'へ', 'を'];

/** Tipos usados em cada exercício do módulo; o desafio final mistura tudo com dificuldade crescente. */
function kindsFor(rule: RuleDefinition, slug: string): QuestionKind[] {
  if (rule.id === 'particulas') {
    if (slug === 'reconhecer') return ['phrase-choice-reading', 'audio-choice-spelling'];
    if (slug === 'completar') return ['gap-choice-kana', 'meaning-tiles-sentence'];
    return ['phrase-choice-reading', 'romaji-choice-spelling', 'gap-choice-kana', 'audio-choice-spelling', 'meaning-tiles-sentence'];
  }
  if (slug === 'ouvir') return ['audio-choice-spelling', 'word-choice-beats'];
  const shared: QuestionKind[] = ['romaji-choice-spelling', 'word-choice-beats', 'word-choice-meaning', 'audio-choice-spelling', 'word-type-romaji', 'romaji-tiles-word', 'meaning-tiles-word', 'audio-tiles-word'];
  return rule.gaps.length ? [...shared, 'gap-choice-kana'] : shared;
}

interface Item { id: string; build: (id: string) => GeneratedQuestion }

function itemsFor(kind: QuestionKind, rule: RuleDefinition, characters: Character[], words: Word[]): Item[] {
  const base = { type: 'char_to_romaji' as const, kind };
  switch (kind) {
    case 'audio-choice-spelling': {
      if (rule.id === 'particulas') return rule.sentences.filter((s) => s.chunks.some((c) => PARTICLES.includes(c))).map((s) => ({ id: s.id, build: (id) => {
        const options = shuffle([s.japanese, phoneticSpelling(s)]);
        return { ...base, id, format: 'choice', prompt: s.japanese, promptSubtext: 'Ouça e escolha a grafia certa da frase', audioPrompt: s.japanese, options, accepted: [s.japanese], correctAnswer: s.japanese };
      } }));
      return rule.pairs.flatMap((pair) => [pair.a, pair.b].map((heard) => ({ id: heard.kana, build: (id: string) => ({
        ...base, id, format: 'choice' as const, prompt: heard.kana, promptSubtext: 'Ouça e escolha a grafia certa', audioPrompt: heard.kana,
        options: shuffle([pair.a.kana, pair.b.kana]), accepted: [heard.kana], correctAnswer: heard.kana,
      }) })));
    }
    case 'word-choice-beats':
      return rule.beats.map((item) => ({ id: item.kana, build: (id) => {
        const numbers = [item.beats - 1, item.beats, item.beats + 1, item.beats + 2].filter((n) => n >= 1).map(String);
        return { ...base, id, format: 'choice', prompt: item.kana, promptSubtext: 'Quantas batidas tem esta palavra?', audioPrompt: item.kana,
          options: numbers, accepted: [String(item.beats)], correctAnswer: String(item.beats) };
      } }));
    case 'gap-choice-kana':
      return rule.gaps.map((gap) => ({ id: gap.id, build: (id) => ({ ...base, id, format: 'choice', type: 'romaji_to_char', prompt: gap.prompt,
        promptSubtext: `Complete: ${gap.hint}`, options: [...gap.options], accepted: [gap.answer], correctAnswer: gap.answer }) }));
    case 'romaji-choice-spelling':
      return rule.spellings.map((item) => ({ id: item.answer, build: (id) => ({ ...base, id, format: 'choice', type: 'romaji_to_char', prompt: item.romaji,
        promptSubtext: 'Escolha a grafia certa', options: shuffle([item.answer, ...item.wrong]), accepted: [item.answer], correctAnswer: item.answer }) }));
    case 'phrase-choice-reading':
      return rule.readings.map((item) => ({ id: item.id, build: (id) => ({ ...base, id, format: 'choice', prompt: item.kana,
        promptSubtext: `Como se lê? (${item.meaning})`, options: shuffle([item.reading, ...item.wrong]), accepted: [item.reading], correctAnswer: item.reading }) }));
    case 'meaning-tiles-sentence':
      return rule.sentences.map((s) => ({ id: s.id, build: (id) => {
        const missing = PARTICLES.filter((p) => !s.chunks.includes(p));
        const options = shuffle([...new Set([...s.chunks, ...missing.slice(0, 1)])]);
        const answer = s.chunks.join('');
        return { ...base, id, format: 'tiles', type: 'romaji_to_char', prompt: s.translation, promptSubtext: 'Monte a frase em japonês', audioPrompt: undefined, options, accepted: [answer], correctAnswer: answer };
      } }));
    default:
      // Tipos de palavra já existentes: mesma montagem do resto do curso, com as palavras do módulo.
      return words.map((w) => ({ id: w.id, build: (id) => buildQuestionFor(kind, id, characters, words, w) }));
  }
}

/** Sequência de tipos: no desafio final a dificuldade cresce; nos treinos os tipos se alternam. */
function sequenceFor(kinds: QuestionKind[], count: number, progressive: boolean): QuestionKind[] {
  if (!progressive) {
    const sequence: QuestionKind[] = [];
    while (sequence.length < count) sequence.push(...shuffle(kinds));
    return sequence.slice(0, count);
  }
  const byLevel = new Map<DifficultyLevel, QuestionKind[]>();
  for (const kind of kinds) byLevel.set(QUESTION_DIFFICULTY[kind], [...(byLevel.get(QUESTION_DIFFICULTY[kind]) ?? []), kind]);
  const levels = [...byLevel.keys()].sort();
  const cursors = new Map<DifficultyLevel, number>();
  const sequence = Array.from({ length: count }, (_, i) => {
    const target = difficultyAt(i, count);
    const level = levels.filter((l) => l <= target).at(-1) ?? levels[0];
    const pool = byLevel.get(level)!;
    const cursor = cursors.get(level) ?? Math.floor(Math.random() * pool.length);
    cursors.set(level, cursor + 1);
    return pool[cursor % pool.length];
  });
  // Toda rodada longa traz cada tipo pelo menos uma vez, sem quebrar a ordem crescente.
  for (const missing of kinds.filter((kind) => !sequence.includes(kind))) {
    const tally = new Map<QuestionKind, number>();
    sequence.forEach((kind) => tally.set(kind, (tally.get(kind) ?? 0) + 1));
    const victim = sequence.findIndex((kind) => (tally.get(kind) ?? 0) > 1 && QUESTION_DIFFICULTY[kind] === QUESTION_DIFFICULTY[missing]);
    const index = victim >= 0 ? victim : sequence.findIndex((kind) => (tally.get(kind) ?? 0) > 1);
    if (index < 0) break;
    sequence[index] = missing;
  }
  return sequence.sort((a, b) => QUESTION_DIFFICULTY[a] - QUESTION_DIFFICULTY[b]);
}

export function generateRuleQuestions(rule: RuleDefinition, slug: string, count: number, characters: Character[], words: Word[], onlyKind?: QuestionKind): GeneratedQuestion[] {
  const ownWords = words.filter((w) => w.module_id === rule.module.id);
  // Um tipo que este módulo não usa (ex.: a sequência de kana soltos) não gera questão: sem isso saía uma pergunta sem resposta.
  if (onlyKind && !kindsFor(rule, 'desafio-final').includes(onlyKind)) throw new Error('Este módulo não usa esse tipo de exercício.');
  const kinds = (onlyKind ? [onlyKind] : kindsFor(rule, slug)).filter((kind) => itemsFor(kind, rule, characters, ownWords).length > 0);
  if (!kinds.length) throw new Error('Este exercício não tem conteúdo disponível.');
  const sequence = sequenceFor(kinds, count, slug === 'desafio-final');
  // Cada tipo sorteia seus itens sem repetir até esgotar; duas questões seguidas nunca tratam do mesmo item.
  const bags = new Map<QuestionKind, Item[]>();
  let lastItem = '';
  return sequence.map((kind, index) => {
    const pool = itemsFor(kind, rule, characters, ownWords);
    let bag = bags.get(kind);
    if (!bag?.length) bag = shuffle(pool);
    let pick = bag.findIndex((item) => item.id !== lastItem);
    if (pick < 0) pick = 0;
    const [item] = bag.splice(pick, 1);
    bags.set(kind, bag);
    lastItem = item.id;
    return { ...item.build(`q_${index}_${kind}_${item.id}`), difficulty: QUESTION_DIFFICULTY[kind] };
  });
}

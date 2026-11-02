import { CHARACTERS, WORDS } from '@/lib/content/data';
import { ExerciseType, Character } from '@/types';

export interface GeneratedQuestion {
  id: string;
  prompt: string;
  promptSubtext?: string;
  type: 'char_to_romaji' | 'romaji_to_char';
  options: string[];
  correctAnswer: string;
}

export interface ClientQuestion {
  id: string;
  prompt: string;
  promptSubtext?: string;
  type: 'char_to_romaji' | 'romaji_to_char';
  options: string[];
}

function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function generateWordQuestions(count: number): GeneratedQuestion[] {
  let selections = [] as typeof WORDS;
  while (selections.length < count) {
    selections = selections.concat(shuffleArray(WORDS));
  }
  selections = selections.slice(0, count);

  return selections.map((word, index) => {
    const others = WORDS.filter((w) => w.id !== word.id);
    if (index % 2 === 0) {
      const distractors = shuffleArray(others.map((w) => w.romaji)).slice(0, 4);
      return {
        id: `q_${index}_${word.id}`,
        prompt: word.kana,
        promptSubtext: `Como se lê? (${word.meaning})`,
        type: 'char_to_romaji' as const,
        options: shuffleArray([word.romaji, ...distractors]),
        correctAnswer: word.romaji,
      };
    }
    const distractors = shuffleArray(others.map((w) => w.kana)).slice(0, 4);
    return {
      id: `q_${index}_${word.id}`,
      prompt: word.romaji,
      promptSubtext: `Qual palavra é esta? (${word.meaning})`,
      type: 'romaji_to_char' as const,
      options: shuffleArray([word.kana, ...distractors]),
      correctAnswer: word.kana,
    };
  });
}

export function generateExerciseQuestions(
  exerciseType: ExerciseType,
  count = 5,
  availableCharacters: Character[] = CHARACTERS
): GeneratedQuestion[] {
  if (exerciseType === 'word') {
    return generateWordQuestions(count);
  }

  const questions: GeneratedQuestion[] = [];
  const charsPool = [...availableCharacters];

  // If count exceeds pool size, repeat shuffled pool
  let selections: Character[] = [];
  while (selections.length < count) {
    selections = selections.concat(shuffleArray(charsPool));
  }
  selections = selections.slice(0, count);

  selections.forEach((char, index) => {
    let mode: 'char_to_romaji' | 'romaji_to_char' =
      exerciseType === 'mixed'
        ? index % 2 === 0
          ? 'char_to_romaji'
          : 'romaji_to_char'
        : exerciseType;

    if (mode === 'char_to_romaji') {
      const allRomaji = availableCharacters.map((c) => c.romaji);
      const otherOptions = allRomaji.filter((r) => r !== char.romaji);
      const shuffledDistractors = shuffleArray(otherOptions).slice(0, 4);
      const options = shuffleArray([char.romaji, ...shuffledDistractors]);

      questions.push({
        id: `q_${index}_${char.id}`,
        prompt: char.japanese_character,
        promptSubtext: 'Qual é o romaji correspondente?',
        type: 'char_to_romaji',
        options,
        correctAnswer: char.romaji,
      });
    } else {
      const allChars = availableCharacters.map((c) => c.japanese_character);
      const otherOptions = allChars.filter((c) => c !== char.japanese_character);
      const shuffledDistractors = shuffleArray(otherOptions).slice(0, 4);
      const options = shuffleArray([char.japanese_character, ...shuffledDistractors]);

      questions.push({
        id: `q_${index}_${char.id}`,
        prompt: char.romaji,
        promptSubtext: 'Qual é o caractere Hiragana correspondente?',
        type: 'romaji_to_char',
        options,
        correctAnswer: char.japanese_character,
      });
    }
  });

  return questions;
}

export function generateSingleChallengeQuestion(
  lastCharacterId?: string,
  availableCharacters: Character[] = CHARACTERS
): GeneratedQuestion {
  const pool =
    availableCharacters.length > 1 && lastCharacterId
      ? availableCharacters.filter((c) => c.id !== lastCharacterId)
      : availableCharacters;

  const char = pool[Math.floor(Math.random() * pool.length)];
  const isRomajiToChar = Math.random() > 0.5;

  if (isRomajiToChar) {
    const allChars = availableCharacters.map((c) => c.japanese_character);
    const otherOptions = allChars.filter((c) => c !== char.japanese_character);
    const options = shuffleArray([char.japanese_character, ...shuffleArray(otherOptions).slice(0, 4)]);

    return {
      id: `${char.id}_${Date.now()}`,
      prompt: char.romaji,
      promptSubtext: 'Identifique o Hiragana correto',
      type: 'romaji_to_char',
      options,
      correctAnswer: char.japanese_character,
    };
  } else {
    const allRomaji = availableCharacters.map((c) => c.romaji);
    const otherOptions = allRomaji.filter((r) => r !== char.romaji);
    const options = shuffleArray([char.romaji, ...shuffleArray(otherOptions).slice(0, 4)]);

    return {
      id: `${char.id}_${Date.now()}`,
      prompt: char.japanese_character,
      promptSubtext: 'Identifique a leitura em Romaji',
      type: 'char_to_romaji',
      options,
      correctAnswer: char.romaji,
    };
  }
}

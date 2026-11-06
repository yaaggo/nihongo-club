import type { Character, Exercise, Module, StageChallenge, Word } from '@/types';
import { DAKUTEN_CHARACTERS, DAKUTEN_WORDS } from './dakuten';
import { DAKUTEN_GROUPS, dakutenFamilyModuleId, type DakutenGroupId } from '@/lib/journey/dakuten';
import type { JourneyStep } from '@/lib/journey/steps';

/** Submódulos de Dakuten e Handakuten: um mapa completo por família, com limites menores que um módulo inteiro. */
export const DAKUTEN_FAMILY_FINAL_QUESTIONS = 30;
export const DAKUTEN_FAMILY_WORDS = 7;
export const DAKUTEN_FAMILY_FIRST_ORDER = 11;
export { dakutenFamilyModuleId };

export function dakutenFamilyModule(groupId: DakutenGroupId): Module {
  const index = DAKUTEN_GROUPS.findIndex(item => item.id === groupId);
  const group = DAKUTEN_GROUPS[index];
  return {
    id: dakutenFamilyModuleId(groupId), stage_id: 'hiragana', slug: `dakuten-${groupId}`,
    title: `${groupId === 'p' ? 'Handakuten' : 'Dakuten'} — ${group.title}`, description: group.description,
    order_index: DAKUTEN_FAMILY_FIRST_ORDER + index,
    is_available: true,
  };
}

export function dakutenFamilyCharacters(groupId: DakutenGroupId): Character[] {
  const group = DAKUTEN_GROUPS.find(item => item.id === groupId)!;
  return DAKUTEN_CHARACTERS.filter(character => group.kana.split(' ').includes(character.japanese_character))
    .map((character, index) => ({ ...character, id: `${character.id}-family`, module_id: dakutenFamilyModuleId(groupId), order_index: index + 1 }));
}

const lineGWordIds = ['word-daku-gakusei', 'word-daku-eiga', 'word-daku-genki', 'word-daku-ginkou', 'word-daku-ringo'];
export const DAKUTEN_G_WORDS: Word[] = [
  ...lineGWordIds.map(id => {
    const word = DAKUTEN_WORDS.find(item => item.id === id);
    if (!word) throw new Error(`Palavra de referência ausente: ${id}`);
    return { ...word, id: `${id}-family`, module_id: dakutenFamilyModuleId('g') };
  }),
  {
    // Substitui かぎ: ぐ não tinha palavra na família; かぎ continua no módulo compartilhado.
    id: 'word-daku-g-kagu', module_id: dakutenFamilyModuleId('g'), kana: 'かぐ', romaji: 'kagu', meaning: 'móvel', aliases: ['móvel', 'móveis', 'mobília'], kanji: '家具',
    example: {
      japanese: 'かぐを かいます。', romaji: 'Kagu o kaimasu.', translation: 'Compro móveis.',
      vocabulary: [{ text: 'かぐ', meaning: 'móveis' }, { text: 'を', meaning: 'marca o objeto da ação' }, { text: 'かいます', meaning: 'compro' }],
      tip: 'かぐ é usado para móveis em geral, como mesa, cadeira e estante.',
    },
  },
  {
    id: 'word-daku-g-gohan', module_id: dakutenFamilyModuleId('g'), kana: 'ごはん', romaji: 'gohan', meaning: 'arroz cozido', aliases: ['arroz cozido'], kanji: 'ご飯',
    example: {
      japanese: 'ごはんを たべます。', romaji: 'Gohan o tabemasu.', translation: 'Como arroz.',
      vocabulary: [{ text: 'ごはん', meaning: 'arroz cozido' }, { text: 'を', meaning: 'marca o objeto da ação' }, { text: 'たべます', meaning: 'como' }],
      tip: 'ごはん pode indicar arroz cozido ou uma refeição; aqui se refere ao arroz.',
    },
  },
];

export function dakutenFamilyExercises(groupId: DakutenGroupId): Exercise[] {
  const moduleId = dakutenFamilyModuleId(groupId);
  return [
    { id: `${moduleId}-reading`, module_id: moduleId, slug: 'leitura', title: 'Leitura', description: 'Pratique a leitura dos caracteres.', exercise_type: 'char_to_romaji', question_count: 8, order_index: 1, is_available: true },
    { id: `${moduleId}-romaji`, module_id: moduleId, slug: 'romaji', title: 'Romaji', description: 'Identifique os caracteres pela leitura.', exercise_type: 'romaji_to_char', question_count: 8, order_index: 2, is_available: true },
    { id: `${moduleId}-words`, module_id: moduleId, slug: 'palavras-contra-o-tempo', title: 'Palavras contra o tempo', description: 'Pratique o vocabulário com cronômetro.', exercise_type: 'word', question_count: 16, order_index: 3, is_available: true },
    { id: `${moduleId}-final`, module_id: moduleId, slug: 'desafio-final', title: 'Desafio final', description: '30 questões progressivas.', exercise_type: 'mixed', question_count: DAKUTEN_FAMILY_FINAL_QUESTIONS, order_index: 4, is_available: true },
  ];
}

export function dakutenFamilyJourney(groupId: DakutenGroupId): JourneyStep[] {
  const moduleId = dakutenFamilyModuleId(groupId);
  return [
    { key: 'learn', number: 1, title: 'Introdução', description: 'Conheça os caracteres e seus sons.' },
    { key: 'questions', number: 2, title: 'Quiz', description: 'Pratique a leitura.', exerciseId: `${moduleId}-reading` },
    { key: 'writing', number: 3, title: 'Caligrafia', description: 'Pratique a escrita dos caracteres.' },
    { key: 'romaji', number: 4, title: 'Romaji', description: 'Identifique os caracteres pela leitura.', exerciseId: `${moduleId}-romaji` },
    { key: 'words', number: 5, title: 'Palavras', description: 'Aprenda as sete palavras desta família.' },
    { key: 'words_speedrun', number: 6, title: 'Velocidade', description: 'Pratique palavras contra o tempo.', exerciseId: `${moduleId}-words` },
    { key: 'summit', number: 7, title: 'Desafio final', description: '30 questões progressivas.', exerciseId: `${moduleId}-final` },
  ];
}

export function dakutenFamilyChallenge(groupId: DakutenGroupId): StageChallenge {
  const group = DAKUTEN_GROUPS.find(item => item.id === groupId)!;
  return {
    id: `challenge-dakuten-${groupId}-tempo`, stage_id: 'hiragana', slug: `modo-tempo-dakuten-${groupId}`,
    title: `Modo Tempo — ${group.title}`,
    description: `Responda em até 60 segundos com o conteúdo até a ${group.title}. O primeiro erro encerra a partida.`,
    max_errors: 1, time_limit_ms: 60000, is_available: true,
  };
}

export const DAKUTEN_FAMILY_MODULES: Module[] = DAKUTEN_GROUPS.map(group => dakutenFamilyModule(group.id));
export const DAKUTEN_FAMILY_CHARACTERS: Character[] = DAKUTEN_GROUPS.flatMap(group => dakutenFamilyCharacters(group.id));
export const DAKUTEN_FAMILY_EXERCISES: Exercise[] = DAKUTEN_GROUPS.flatMap(group => dakutenFamilyExercises(group.id));
export const DAKUTEN_FAMILY_CHALLENGES: StageChallenge[] = DAKUTEN_GROUPS.map(group => dakutenFamilyChallenge(group.id));

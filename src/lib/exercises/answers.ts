import { CONNECTION_RULES_PREFIX, connectionPairKey, readConnections, validConnectionSelection, type ConnectionBoard } from './connections';

export type QuestionFormat = 'choice' | 'typed' | 'tiles' | 'connections' | 'search';

/** Normaliza texto digitado: sem maiúsculas, acentos, pontuação nem espaços sobrando. */
export function normalizeAnswer(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.,!?;:'"()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Valida a resposta no servidor. Escolhas e peças exigem igualdade exata; digitação é tolerante. */
export function isAnswerCorrect(format: QuestionFormat, submitted: string, accepted: string[]): boolean {
  if (typeof submitted !== 'string' || submitted.trim() === '') return false;

  if (format === 'connections') {
    const rules = accepted.find((answer) => answer.startsWith(CONNECTION_RULES_PREFIX));
    if (!rules) return false;
    try { return isConnectionAnswerCorrect(submitted, JSON.parse(rules.slice(CONNECTION_RULES_PREFIX.length))); }
    catch { return false; }
  }

  if (format === 'typed') {
    const given = normalizeAnswer(submitted);
    return accepted.some((a) => normalizeAnswer(a) === given);
  }
  return accepted.includes(submitted);
}

/** Hash determinístico para conferência imediata de resposta no client sem expor texto puro */
export function hashAnswer(text: string, format?: QuestionFormat): string {
  const str = format === 'typed' ? normalizeAnswer(text) : text;
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return (hash >>> 0).toString(36);
}

/**
 * Gabarito das questões de digitar, embaralhado (não é segurança, só não fica legível no JSON nem no DevTools),
 * para a tela mostrar "a resposta certa era…" depois de um erro. Os hashes acima já são fáceis de reverter.
 */
const SEAL_KEY = 'nihongo-climb';
function xorSeal(text: string): string {
  return Array.from(text, (ch, i) => String.fromCharCode(ch.charCodeAt(0) ^ SEAL_KEY.charCodeAt(i % SEAL_KEY.length))).join('');
}
export function sealAnswer(text: string): string {
  return btoa(xorSeal(encodeURIComponent(text)));
}
export function openSealedAnswer(sealed?: string): string | undefined {
  if (!sealed) return undefined;
  try { return decodeURIComponent(xorSeal(atob(sealed))); } catch { return undefined; }
}

/** Tempo que a resposta certa fica na tela depois de um erro de digitação, antes da próxima questão. */
export const TYPED_REVEAL_MS = 2200;
/** A questão é de digitar e o cliente tem o gabarito para mostrar depois de um erro. */
export function revealsTypedAnswer(question: { format: QuestionFormat; revealSealed?: string }): boolean {
  return question.format === 'typed' && !!question.revealSealed;
}

/** Valida no cliente se a opção escolhida ou digitada é correta através dos hashes das respostas aceitas */
export function isClientAnswerCorrect(
  format: QuestionFormat,
  submitted: string,
  acceptedHashes?: string[],
  connections?: ConnectionBoard
): boolean | undefined {
  if (format === 'connections') return connections ? isConnectionAnswerCorrect(submitted, connections) : undefined;
  if (!acceptedHashes || acceptedHashes.length === 0) return undefined;
  if (typeof submitted !== 'string' || submitted.trim() === '') return false;
  const hash = hashAnswer(submitted, format);
  return acceptedHashes.includes(hash);
}

export function isConnectionAnswerCorrect(submitted: string, board: ConnectionBoard): boolean {
  const pairs = readConnections(submitted);
  return pairs !== null && validConnectionSelection(pairs, board) && pairs.every((pair) => board.pairHashes.includes(hashAnswer(connectionPairKey(pair))));
}

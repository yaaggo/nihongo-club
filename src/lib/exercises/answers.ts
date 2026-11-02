export type QuestionFormat = 'choice' | 'typed' | 'tiles';

/** Normaliza texto digitado: sem maiúsculas, acentos, pontuação nem espaços sobrando. */
export function normalizeAnswer(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[.,!?;:'"()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Valida a resposta no servidor. Escolhas e peças exigem igualdade exata; digitação é tolerante. */
export function isAnswerCorrect(format: QuestionFormat, submitted: string, accepted: string[]): boolean {
  if (typeof submitted !== 'string' || submitted.trim() === '') return false;

  if (format === 'typed') {
    const given = normalizeAnswer(submitted);
    return accepted.some((a) => normalizeAnswer(a) === given);
  }
  return accepted.includes(submitted);
}

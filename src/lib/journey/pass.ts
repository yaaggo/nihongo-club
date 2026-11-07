/**
 * Aprovação no Desafio final (etapa `summit`): basta 90% de acerto. As demais etapas continuam exigindo 100%.
 * O ranking de tempo (e os recordes) continuam exigindo 100%: só tentativas sem erro entram.
 * Espelhado no banco (`sync_module_rp`): `correct_answers * 10 >= question_count * 9`.
 */
export const FINAL_PASS_PERCENT = 90;

/** Mínimo de acertos para passar no desafio final com `questionCount` questões (56 → 51, 20 → 18, 12 → 11). */
export const finalMinCorrect = (questionCount: number) => Math.ceil((questionCount * FINAL_PASS_PERCENT) / 100);

/** Máximo de erros que ainda aprovam (56 → 5, 20 → 2, 12 → 1). */
export const finalMaxErrors = (questionCount: number) => Math.max(0, questionCount - finalMinCorrect(questionCount));

export const passesFinal = (correct: number, questionCount: number) => questionCount > 0 && correct >= finalMinCorrect(questionCount);

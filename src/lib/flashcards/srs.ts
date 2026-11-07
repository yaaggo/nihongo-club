/**
 * Repetição espaçada dos flashcards (estilo Leitner/Anki), igual ao banco (`record_flashcard_review`):
 * caixas 0..5; acertar sobe uma caixa, errar desce duas; cada caixa tem um prazo até a próxima revisão.
 */
export interface WordStat {
  seen: number; correct: number; wrong: number; streak: number; box: number;
  dueAt: string | null; lastSeenAt: string | null; lastWrongAt: string | null;
}

const MINUTE = 60_000, DAY = 24 * 60 * MINUTE;
/** Prazo até rever a palavra, por caixa: 10 min, 1, 3, 7, 14 e 30 dias. */
export const BOX_DELAYS_MS = [10 * MINUTE, DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY] as const;
export const MAX_BOX = BOX_DELAYS_MS.length - 1;
export const DAY_MS = DAY;

export const emptyStat = (): WordStat => ({ seen: 0, correct: 0, wrong: 0, streak: 0, box: 0, dueAt: null, lastSeenAt: null, lastWrongAt: null });

export function nextStat(previous: WordStat | undefined, correct: boolean, now: number): WordStat {
  const before = previous ?? emptyStat();
  const box = correct ? Math.min(MAX_BOX, before.box + 1) : Math.max(0, before.box - 2);
  return {
    seen: before.seen + 1, correct: before.correct + (correct ? 1 : 0), wrong: before.wrong + (correct ? 0 : 1), streak: correct ? before.streak + 1 : 0, box,
    dueAt: new Date(now + BOX_DELAYS_MS[box]).toISOString(), lastSeenAt: new Date(now).toISOString(), lastWrongAt: correct ? before.lastWrongAt : new Date(now).toISOString(),
  };
}

/** Converte a linha do banco (snake_case) no formato do app. */
export function statFromRow(row: Record<string, unknown>): WordStat {
  const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : Number(value) || 0);
  const text = (value: unknown) => (typeof value === 'string' ? value : null);
  return { seen: number(row.seen), correct: number(row.correct), wrong: number(row.wrong), streak: number(row.streak), box: Math.min(MAX_BOX, Math.max(0, number(row.box))),
    dueAt: text(row.due_at), lastSeenAt: text(row.last_seen_at), lastWrongAt: text(row.last_wrong_at) };
}

import { createHmac, timingSafeEqual } from 'node:crypto';
import { authSecret } from '@/lib/auth/session';
import { isAnswerCorrect } from '@/lib/exercises/answers';
import type { GuidedItem } from './tutorial';

const TTL = 2 * 60 * 60 * 1000;
const signature = (payload: string) => createHmac('sha256', authSecret()).update(`words-completion-v1:${payload}`).digest('base64url');
export function createWordsProof(userId: string, moduleId: string, items: GuidedItem[]) {
  const payload = Buffer.from(JSON.stringify({ userId, moduleId, expires: Date.now() + TTL,
    questions: items.map((item) => ({ format: item.question?.format ?? (item.kind === 'build' ? 'tiles' : 'choice'), accepted: item.accepted ?? [item.answer] })) })).toString('base64url');
  return `${payload}.${signature(payload)}`;
}
export function validateWordsProof(userId: string, moduleId: string, token: unknown, answers: unknown): boolean {
  if (typeof token !== 'string' || token.length > 100000 || !Array.isArray(answers) || answers.length > 500 || !answers.every((a) => typeof a === 'string' && a.length <= 1000)) return false;
  try {
    const [payload, provided, extra] = token.split('.');
    if (!payload || !provided || extra) return false;
    const expected = Buffer.from(signature(payload));
    const received = Buffer.from(provided);
    if (expected.length !== received.length || !timingSafeEqual(expected,received)) return false;
    const proof = JSON.parse(Buffer.from(payload,'base64url').toString());
    return proof.userId === userId && proof.moduleId === moduleId && proof.expires > Date.now() &&
      proof.questions.length > 0 && proof.questions.length === answers.length &&
      proof.questions.every((q: { format: Parameters<typeof isAnswerCorrect>[0]; accepted: string[] }, i: number) => isAnswerCorrect(q.format, answers[i], q.accepted));
  } catch { return false; }
}

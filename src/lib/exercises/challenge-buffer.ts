import { randomUUID } from 'node:crypto';
import type { Character, Word } from '@/types';
import { generateTimeModeQuestion, type GeneratedQuestion } from './generator';

export const TIME_QUESTION_BUFFER_SIZE = 12;

/** Stored with the attempt; clients never generate their own scoring questions. */
export function fillTimeQuestionBuffer(queue: GeneratedQuestion[], characters?: Character[], words?: Word[], moduleId?: string) {
  while (queue.length < TIME_QUESTION_BUFFER_SIZE) {
    const question = generateTimeModeQuestion(undefined, characters, words, { currentModuleId: moduleId });
    // A whole buffer can be generated within one millisecond.
    queue.push({ ...question, id: `${question.id}_${randomUUID()}` });
  }
  return queue;
}

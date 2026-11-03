import { GeneratedQuestion } from './generator';

interface ActiveExerciseSession {
  attemptId: string;
  userId: string;
  exerciseId: string;
  startedAt: number;
  questions: GeneratedQuestion[];
}

interface ActiveChallengeSession {
  attemptId: string;
  userId: string;
  challengeId: string;
  moduleId?: string;
  startedAt: number;
  currentQuestion: GeneratedQuestion;
  correctAnswers: number;
  incorrectAnswers: number;
  lastCharacterId?: string;
}

const activeExerciseStore = (globalThis as unknown as {
  __activeExercises?: Map<string, ActiveExerciseSession>;
});
if (!activeExerciseStore.__activeExercises) {
  activeExerciseStore.__activeExercises = new Map();
}
export const activeExercises = activeExerciseStore.__activeExercises;

const activeChallengeStore = (globalThis as unknown as {
  __activeChallenges?: Map<string, ActiveChallengeSession>;
});
if (!activeChallengeStore.__activeChallenges) {
  activeChallengeStore.__activeChallenges = new Map();
}
export const activeChallenges = activeChallengeStore.__activeChallenges;

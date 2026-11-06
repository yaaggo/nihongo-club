/** Cargo da conta: aluno disputa as classificações; professor não participa de nenhuma. */
export type UserRole = 'student' | 'teacher';

export interface User {
  id: string;
  username: string;
  password_hash: string;
  internal_email: string;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio?: string;
  banner_url?: string | null;
  avatar_frame?: string;
  role?: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Stage {
  id: string;
  slug: string;
  title: string;
  description: string;
  order_index: number;
  is_available: boolean;
}

export interface Module {
  id: string;
  stage_id: string;
  slug: string;
  title: string;
  description: string;
  order_index: number;
  is_available: boolean;
}

export interface Character {
  id: string;
  module_id: string;
  japanese_character: string;
  romaji: string;
  pronunciation: string;
  mnemonic?: string | null;
  stroke_count?: number;
  order_index: number;
}

export type ExerciseType = 'char_to_romaji' | 'romaji_to_char' | 'mixed' | 'word';

export interface Word {
  id: string;
  module_id: string;
  kana: string;
  romaji: string;
  meaning: string;
  /** Outras traduções aceitas ao digitar. */
  aliases?: string[];
  kanji?: string | null;
  example?: { japanese: string; romaji: string; translation: string; vocabulary: { text: string; meaning: string }[]; tip: string } | null;
}

export interface Exercise {
  id: string;
  module_id: string;
  slug: string;
  title: string;
  description: string;
  exercise_type: ExerciseType;
  question_count: number;
  order_index: number;
  is_available: boolean;
}

export interface ExerciseAttempt {
  id: string;
  user_id: string;
  exercise_id: string;
  started_at: string;
  completed_at?: string | null;
  duration_ms?: number | null;
  correct_answers: number;
  incorrect_answers: number;
  is_completed: boolean;
  status: 'in_progress' | 'completed' | 'abandoned';
}

export interface StageChallenge {
  id: string;
  stage_id: string;
  slug: string;
  title: string;
  description: string;
  max_errors: number;
  /** Quando definido, a partida acaba após esse tempo (Modo Tempo). */
  time_limit_ms?: number;
  is_available: boolean;
}

export interface StageChallengeAttempt {
  id: string;
  user_id: string;
  challenge_id: string;
  started_at: string;
  completed_at?: string | null;
  duration_ms?: number | null;
  correct_answers: number;
  incorrect_answers: number;
  status: 'in_progress' | 'completed';
}

export interface ExerciseLeaderboardEntry {
  exercise_id: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  duration_ms: number;
  correct_answers: number;
  incorrect_answers: number;
  completed_at: string;
  rank_position: number;
}

export interface ChallengeLeaderboardEntry {
  challenge_id: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  correct_answers: number;
  incorrect_answers: number;
  duration_ms: number;
  completed_at: string;
  rank_position: number;
}

export interface SessionUser {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  role?: UserRole;
}

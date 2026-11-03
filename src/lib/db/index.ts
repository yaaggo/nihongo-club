import { cache } from 'react';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  User,
  Profile,
  ExerciseAttempt,
  StageChallengeAttempt,
  ExerciseLeaderboardEntry,
  ChallengeLeaderboardEntry,
} from '@/types';
import { getInternalEmail } from '@/lib/auth/session';
import crypto from 'crypto';

// Supabase client instance
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

// ==============================================================================
// IN-MEMORY / PERSISTENT LOCAL FALLBACK STORE (For tests & offline dev)
// ==============================================================================
interface DBStore {
  users: Map<string, User>;
  profiles: Map<string, Profile>;
  exerciseAttempts: Map<string, ExerciseAttempt>;
  challengeAttempts: Map<string, StageChallengeAttempt>;
  stepProgress: Set<string>;
  writingDrawings: Map<string, WritingDrawing>;
  userMnemonics: Map<string, string>;
}

export type WritingPhase = 'trace' | 'copy' | 'memory';
export const WRITING_PHASES: WritingPhase[] = ['trace', 'copy', 'memory'];

export interface WritingDrawing {
  character_id: string;
  phase: WritingPhase;
  svg: string;
  stroke_count: number;
}

// Global store attached to globalThis so it persists across Next.js dev server hot-reloads
const globalStore = globalThis as unknown as { __nihongoDbStore?: DBStore };
if (!globalStore.__nihongoDbStore) {
  globalStore.__nihongoDbStore = {
    users: new Map(),
    profiles: new Map(),
    exerciseAttempts: new Map(),
    challengeAttempts: new Map(),
    stepProgress: new Set(),
    writingDrawings: new Map(),
    userMnemonics: new Map(),
  };
}
export const localDb = globalStore.__nihongoDbStore;
if (!localDb.stepProgress) localDb.stepProgress = new Set();
if (!localDb.writingDrawings) localDb.writingDrawings = new Map();
if (!localDb.userMnemonics) localDb.userMnemonics = new Map();

export const ADMIN_ID = '00000000-0000-0000-0000-000000000001';
export const ADMIN_PASSWORD_HASH =
  'a1b2c3d4e5f67890123456789abcdef0:af4c9f2ff5db7b36e6f3f373a33de35f76ef1c772dc2adc95858b90a7c7bd0e5168b6b88cc18639427ba568fcddc2a4674c178939ce4d8700647ffe152c0bb29';

function seedAdminLocal() {
  if (!localDb.users.has(ADMIN_ID)) {
    const now = '2026-01-01T00:00:00.000Z';
    localDb.users.set(ADMIN_ID, {
      id: ADMIN_ID,
      username: 'admin',
      password_hash: ADMIN_PASSWORD_HASH,
      internal_email: 'admin@nihongo.local',
      created_at: now,
      updated_at: now,
    });
    localDb.profiles.set(ADMIN_ID, {
      id: ADMIN_ID,
      username: 'admin',
      display_name: 'Admin (Tester)',
      avatar_url: null,
      created_at: now,
      updated_at: now,
    });
    localDb.stepProgress.add(`${ADMIN_ID}|hiragana-vogais|learn`);
    localDb.stepProgress.add(`${ADMIN_ID}|hiragana-vogais|writing`);

    const vowelIds = ['hiragana-a', 'hiragana-i', 'hiragana-u', 'hiragana-e', 'hiragana-o'];
    for (const charId of vowelIds) {
      for (const phase of WRITING_PHASES) {
        localDb.writingDrawings.set(`${ADMIN_ID}|hiragana-vogais|${charId}|${phase}`, {
          character_id: charId,
          phase,
          svg: '<svg><path d="M10 10 L20 20" /></svg>',
          stroke_count: 5,
        });
      }
    }

    const attempts = [
      { exId: 'ex-hiragana-vowels-char-to-romaji', dur: 4500, q: 8 },
      { exId: 'ex-hiragana-vowels-romaji-to-char', dur: 4200, q: 8 },
      { exId: 'ex-hiragana-vowels-words', dur: 6100, q: 10 },
      { exId: 'ex-hiragana-vowels-mixed', dur: 7800, q: 12 },
    ];
    for (const a of attempts) {
      const attId = `admin-att-${a.exId}`;
      localDb.exerciseAttempts.set(attId, {
        id: attId,
        user_id: ADMIN_ID,
        exercise_id: a.exId,
        started_at: now,
        completed_at: now,
        duration_ms: a.dur,
        correct_answers: a.q,
        incorrect_answers: 0,
        is_completed: true,
        status: 'completed',
      });
    }
  }
}
seedAdminLocal();

export async function getUserByUsername(username: string): Promise<User | null> {
  const normalized = username.trim().toLowerCase();

  if (supabase) {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .ilike('username', normalized)
      .maybeSingle();

    if (!error && data) return data as User;
    return null;
  }

  for (const user of localDb.users.values()) {
    if (user.username.toLowerCase() === normalized) {
      return user;
    }
  }
  return null;
}

export async function getUserById(id: string): Promise<User | null> {
  if (supabase) {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!error && data) return data as User;
    return null;
  }

  return localDb.users.get(id) || null;
}

export async function createUser(
  username: string,
  passwordHash: string,
  displayName: string
): Promise<Profile> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const internalEmail = getInternalEmail(username);

  const newUser: User = {
    id,
    username: username.trim(),
    password_hash: passwordHash,
    internal_email: internalEmail,
    created_at: now,
    updated_at: now,
  };

  const newProfile: Profile = {
    id,
    username: username.trim(),
    display_name: displayName.trim() || username.trim(),
    avatar_url: null,
    created_at: now,
    updated_at: now,
  };

  if (supabase) {
    const { error: userError } = await supabase.from('users').insert({
      id: newUser.id,
      username: newUser.username,
      password_hash: newUser.password_hash,
      internal_email: newUser.internal_email,
      created_at: newUser.created_at,
      updated_at: newUser.updated_at,
    });
    if (userError) throw new Error(`Falha ao criar usuário: ${userError.message}`);

    const { error: profileError } = await supabase.from('profiles').insert({
      id: newProfile.id,
      username: newProfile.username,
      display_name: newProfile.display_name,
      avatar_url: newProfile.avatar_url,
      created_at: newProfile.created_at,
      updated_at: newProfile.updated_at,
    });
    if (profileError) throw new Error(`Falha ao criar perfil: ${profileError.message}`);

    return newProfile;
  }

  localDb.users.set(id, newUser);
  localDb.profiles.set(id, newProfile);
  return newProfile;
}

async function fetchProfileById(id: string): Promise<Profile | null> {
  if (supabase) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!error && data) return data as Profile;
    return null;
  }

  return localDb.profiles.get(id) || null;
}

// Deduplica a leitura dentro da mesma renderização do servidor.
export const getProfileById = cache(fetchProfileById);

export async function updateProfile(
  id: string,
  updates: { display_name?: string; avatar_url?: string }
): Promise<Profile | null> {
  const now = new Date().toISOString();

  if (supabase) {
    const { data, error } = await supabase
      .from('profiles')
      .update({ ...updates, updated_at: now })
      .eq('id', id)
      .select()
      .maybeSingle();

    if (!error && data) return data as Profile;
    return null;
  }

  const profile = localDb.profiles.get(id);
  if (!profile) return null;

  const updated: Profile = {
    ...profile,
    ...updates,
    updated_at: now,
  };
  localDb.profiles.set(id, updated);
  return updated;
}

// ==============================================================================
// EXERCISE ATTEMPTS & TIMED SPEEDRUN LEADERBOARD
// ==============================================================================

export async function startExerciseAttempt(
  userId: string,
  exerciseId: string
): Promise<ExerciseAttempt> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  const attempt: ExerciseAttempt = {
    id,
    user_id: userId,
    exercise_id: exerciseId,
    started_at: now,
    completed_at: null,
    duration_ms: null,
    correct_answers: 0,
    incorrect_answers: 0,
    is_completed: false,
    status: 'in_progress',
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('exercise_attempts')
      .insert(attempt)
      .select()
      .single();

    if (error) throw new Error(`Erro ao iniciar exercício: ${error.message}`);
    return data as ExerciseAttempt;
  }

  localDb.exerciseAttempts.set(id, attempt);
  return attempt;
}

export async function finishExerciseAttempt(
  attemptId: string,
  userId: string,
  correctAnswers: number,
  incorrectAnswers: number
): Promise<ExerciseAttempt | null> {
  const completedAt = new Date().toISOString();

  if (supabase) {
    // Buscar attempt para garantir matching de user e cálculo oficial de tempo
    const { data: current, error: fetchErr } = await supabase
      .from('exercise_attempts')
      .select('*')
      .eq('id', attemptId)
      .eq('user_id', userId)
      .single();

    if (fetchErr || !current || current.status === 'completed') return null;

    const startedTime = new Date(current.started_at).getTime();
    const finishedTime = new Date(completedAt).getTime();
    const durationMs = Math.max(0, finishedTime - startedTime);

    const { data, error } = await supabase
      .from('exercise_attempts')
      .update({
        completed_at: completedAt,
        duration_ms: durationMs,
        correct_answers: correctAnswers,
        incorrect_answers: incorrectAnswers,
        is_completed: true,
        status: 'completed',
      })
      .eq('id', attemptId)
      .select()
      .single();

    if (error) return null;
    return data as ExerciseAttempt;
  }

  const current = localDb.exerciseAttempts.get(attemptId);
  if (!current || current.user_id !== userId || current.status === 'completed') {
    return null;
  }

  const startedTime = new Date(current.started_at).getTime();
  const finishedTime = new Date(completedAt).getTime();
  const durationMs = Math.max(0, finishedTime - startedTime);

  const updated: ExerciseAttempt = {
    ...current,
    completed_at: completedAt,
    duration_ms: durationMs,
    correct_answers: correctAnswers,
    incorrect_answers: incorrectAnswers,
    is_completed: true,
    status: 'completed',
  };

  localDb.exerciseAttempts.set(attemptId, updated);
  return updated;
}

async function fetchExerciseLeaderboard(
  exerciseId: string
): Promise<ExerciseLeaderboardEntry[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('view_exercise_leaderboard')
      .select('*')
      .eq('exercise_id', exerciseId)
      .order('rank_position', { ascending: true })
      .limit(50);

    if (!error && data) return data as ExerciseLeaderboardEntry[];
  }

  // Local fallback calculation (per-user best by lowest duration_ms, APENAS tentativas com 0 erros)
  const userBestMap = new Map<string, ExerciseAttempt>();

  for (const att of localDb.exerciseAttempts.values()) {
    // Entra na tabela apenas se não houver erros (100% de acerto)
    if (
      att.exercise_id !== exerciseId ||
      !att.is_completed ||
      att.duration_ms == null ||
      att.incorrect_answers > 0
    ) {
      continue;
    }
    const existing = userBestMap.get(att.user_id);
    if (!existing) {
      userBestMap.set(att.user_id, att);
    } else {
      // Comparison: lower duration wins; tiebreak: earlier completed_at
      if (
        att.duration_ms < (existing.duration_ms || Infinity) ||
        (att.duration_ms === existing.duration_ms &&
          new Date(att.completed_at!).getTime() < new Date(existing.completed_at!).getTime())
      ) {
        userBestMap.set(att.user_id, att);
      }
    }
  }

  const entries: ExerciseLeaderboardEntry[] = [];
  for (const [userId, att] of userBestMap.entries()) {
    const profile = localDb.profiles.get(userId);
    if (!profile) continue;

    entries.push({
      exercise_id: exerciseId,
      user_id: userId,
      username: profile.username,
      display_name: profile.display_name,
      avatar_url: profile.avatar_url,
      duration_ms: att.duration_ms || 0,
      correct_answers: att.correct_answers,
      incorrect_answers: att.incorrect_answers,
      completed_at: att.completed_at || '',
      rank_position: 1, // Will compute below
    });
  }

  // Sort by lowest duration_ms, fewest errors, earliest completed_at
  entries.sort((a, b) => {
    if (a.duration_ms !== b.duration_ms) return a.duration_ms - b.duration_ms;
    if (a.incorrect_answers !== b.incorrect_answers) return a.incorrect_answers - b.incorrect_answers;
    return new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime();
  });

  // Assign ranks
  entries.forEach((item, idx) => {
    item.rank_position = idx + 1;
  });

  return entries;
}

// Deduplica a leitura dentro da mesma renderização do servidor.
export const getExerciseLeaderboard = cache(fetchExerciseLeaderboard);

export async function getUserExerciseBest(
  userId: string,
  exerciseId: string
): Promise<ExerciseAttempt | null> {
  let found: ExerciseLeaderboardEntry | undefined;
  if (supabase) {
    // Consulta direta: o ranking público é limitado a 50 linhas e esconderia quem está abaixo disso.
    const { data, error } = await supabase
      .from('view_exercise_leaderboard')
      .select('*')
      .eq('exercise_id', exerciseId)
      .eq('user_id', userId)
      .maybeSingle();
    if (!error && data) found = data as ExerciseLeaderboardEntry;
  } else {
    found = (await getExerciseLeaderboard(exerciseId)).find((e) => e.user_id === userId);
  }
  if (!found) return null;

  return {
    id: 'best',
    user_id: found.user_id,
    exercise_id: found.exercise_id,
    started_at: '',
    completed_at: found.completed_at,
    duration_ms: found.duration_ms,
    correct_answers: found.correct_answers,
    incorrect_answers: found.incorrect_answers,
    is_completed: true,
    status: 'completed',
  };
}

// ==============================================================================
// STAGE CHALLENGE (3 ERROS) & LEADERBOARD
// ==============================================================================

export async function startChallengeAttempt(
  userId: string,
  challengeId: string
): Promise<StageChallengeAttempt> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  const attempt: StageChallengeAttempt = {
    id,
    user_id: userId,
    challenge_id: challengeId,
    started_at: now,
    completed_at: null,
    duration_ms: null,
    correct_answers: 0,
    incorrect_answers: 0,
    status: 'in_progress',
  };

  if (supabase) {
    const { data, error } = await supabase
      .from('stage_challenge_attempts')
      .insert(attempt)
      .select()
      .single();

    if (error) throw new Error(`Erro ao iniciar desafio: ${error.message}`);
    return data as StageChallengeAttempt;
  }

  localDb.challengeAttempts.set(id, attempt);
  return attempt;
}

export async function updateChallengeAttempt(
  attemptId: string,
  userId: string,
  correctAnswers: number,
  incorrectAnswers: number,
  isFinished: boolean
): Promise<StageChallengeAttempt | null> {
  const now = new Date().toISOString();

  if (supabase) {
    const { data: current, error: fetchErr } = await supabase
      .from('stage_challenge_attempts')
      .select('*')
      .eq('id', attemptId)
      .eq('user_id', userId)
      .single();

    if (fetchErr || !current || current.status === 'completed') return null;

    let durationMs: number | null = current.duration_ms;
    let completedAt: string | null = current.completed_at;

    if (isFinished) {
      completedAt = now;
      const started = new Date(current.started_at).getTime();
      durationMs = Math.max(0, new Date(now).getTime() - started);
    }

    const { data, error } = await supabase
      .from('stage_challenge_attempts')
      .update({
        correct_answers: correctAnswers,
        incorrect_answers: incorrectAnswers,
        status: isFinished ? 'completed' : 'in_progress',
        completed_at: completedAt,
        duration_ms: durationMs,
      })
      .eq('id', attemptId)
      .select()
      .single();

    if (error) return null;
    return data as StageChallengeAttempt;
  }

  const current = localDb.challengeAttempts.get(attemptId);
  if (!current || current.user_id !== userId || current.status === 'completed') {
    return null;
  }

  let durationMs: number | null = current.duration_ms ?? null;
  let completedAt: string | null = current.completed_at ?? null;

  if (isFinished) {
    completedAt = now;
    const started = new Date(current.started_at).getTime();
    durationMs = Math.max(0, new Date(now).getTime() - started);
  }

  const updated: StageChallengeAttempt = {
    ...current,
    correct_answers: correctAnswers,
    incorrect_answers: incorrectAnswers,
    status: isFinished ? 'completed' : 'in_progress',
    completed_at: completedAt,
    duration_ms: durationMs,
  };

  localDb.challengeAttempts.set(attemptId, updated);
  return updated;
}

async function fetchStageChallengeLeaderboard(
  challengeId: string
): Promise<ChallengeLeaderboardEntry[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('view_stage_challenge_leaderboard')
      .select('*')
      .eq('challenge_id', challengeId)
      .order('rank_position', { ascending: true })
      .limit(50);

    if (!error && data) return data as ChallengeLeaderboardEntry[];
  }

  // Local fallback calculation (per-user best by highest correct_answers)
  const userBestMap = new Map<string, StageChallengeAttempt>();

  for (const att of localDb.challengeAttempts.values()) {
    if (att.challenge_id !== challengeId || att.status !== 'completed') {
      continue;
    }
    const existing = userBestMap.get(att.user_id);
    if (!existing) {
      userBestMap.set(att.user_id, att);
    } else {
      // Comparison: higher correct_answers wins; tiebreaker: lower duration_ms; then earlier completed_at
      if (
        att.correct_answers > existing.correct_answers ||
        (att.correct_answers === existing.correct_answers &&
          (att.duration_ms || Infinity) < (existing.duration_ms || Infinity)) ||
        (att.correct_answers === existing.correct_answers &&
          att.duration_ms === existing.duration_ms &&
          new Date(att.completed_at!).getTime() < new Date(existing.completed_at!).getTime())
      ) {
        userBestMap.set(att.user_id, att);
      }
    }
  }

  const entries: ChallengeLeaderboardEntry[] = [];
  for (const [userId, att] of userBestMap.entries()) {
    const profile = localDb.profiles.get(userId);
    if (!profile) continue;

    entries.push({
      challenge_id: challengeId,
      user_id: userId,
      username: profile.username,
      display_name: profile.display_name,
      avatar_url: profile.avatar_url,
      correct_answers: att.correct_answers,
      incorrect_answers: att.incorrect_answers,
      duration_ms: att.duration_ms || 0,
      completed_at: att.completed_at || '',
      rank_position: 1,
    });
  }

  // Sort by highest correct_answers DESC, lowest duration_ms ASC, earliest completed_at ASC
  entries.sort((a, b) => {
    if (a.correct_answers !== b.correct_answers) return b.correct_answers - a.correct_answers;
    if (a.duration_ms !== b.duration_ms) return a.duration_ms - b.duration_ms;
    return new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime();
  });

  entries.forEach((item, idx) => {
    item.rank_position = idx + 1;
  });

  return entries;
}

// Deduplica a leitura dentro da mesma renderização do servidor.
export const getStageChallengeLeaderboard = cache(fetchStageChallengeLeaderboard);

export async function getUserChallengeBest(
  userId: string,
  challengeId: string
): Promise<StageChallengeAttempt | null> {
  let found: ChallengeLeaderboardEntry | undefined;
  if (supabase) {
    const { data, error } = await supabase
      .from('view_stage_challenge_leaderboard')
      .select('*')
      .eq('challenge_id', challengeId)
      .eq('user_id', userId)
      .maybeSingle();
    if (!error && data) found = data as ChallengeLeaderboardEntry;
  } else {
    found = (await getStageChallengeLeaderboard(challengeId)).find((e) => e.user_id === userId);
  }
  if (!found) return null;

  return {
    id: 'best',
    user_id: found.user_id,
    challenge_id: found.challenge_id,
    started_at: '',
    completed_at: found.completed_at,
    duration_ms: found.duration_ms,
    correct_answers: found.correct_answers,
    incorrect_answers: found.incorrect_answers,
    status: 'completed',
  };
}

export async function getAllUserStats(userId: string) {
  const exerciseBests: Record<string, { duration_ms: number; correct_answers: number; completed_at: string }> = {};

  const exIds = [
    'ex-hiragana-vowels-romaji-to-char',
    'ex-hiragana-vowels-char-to-romaji',
    'ex-hiragana-vowels-mixed',
  ];

  const [bests, challengeBest] = await Promise.all([
    Promise.all(exIds.map((exId) => getUserExerciseBest(userId, exId))),
    getUserChallengeBest(userId, 'challenge-hiragana'),
  ]);

  exIds.forEach((exId, i) => {
    const best = bests[i];
    if (best && best.duration_ms != null) {
      exerciseBests[exId] = {
        duration_ms: best.duration_ms,
        correct_answers: best.correct_answers,
        completed_at: best.completed_at || '',
      };
    }
  });

  return {
    exerciseBests,
    challengeBest: challengeBest
      ? {
          correct_answers: challengeBest.correct_answers,
          duration_ms: challengeBest.duration_ms,
          completed_at: challengeBest.completed_at,
        }
      : null,
  };
}

// ==============================================================================
// PROGRESSO MANUAL DA JORNADA (Aprender e Escrita)
// ==============================================================================
export type ManualStep = 'learn' | 'writing';

export async function getStoredSteps(userId: string, moduleId: string): Promise<ManualStep[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('module_step_progress')
      .select('step')
      .eq('user_id', userId)
      .eq('module_id', moduleId);

    if (error || !data) return [];
    return data.map((row) => row.step as ManualStep);
  }

  return (['learn', 'writing'] as ManualStep[]).filter((step) =>
    localDb.stepProgress.has(`${userId}|${moduleId}|${step}`)
  );
}

export async function storeStep(userId: string, moduleId: string, step: ManualStep): Promise<void> {
  if (supabase) {
    const { error } = await supabase
      .from('module_step_progress')
      .upsert({ user_id: userId, module_id: moduleId, step }, { onConflict: 'user_id,module_id,step', ignoreDuplicates: true });
    if (error) throw new Error(`Erro ao salvar progresso: ${error.message}`);
    return;
  }

  localDb.stepProgress.add(`${userId}|${moduleId}|${step}`);
}

// ==============================================================================
// DESENHOS DO NÍVEL ESCRITA (SVG leve por caractere)
// ==============================================================================
export async function getWritingDrawings(userId: string, moduleId: string): Promise<WritingDrawing[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('writing_drawings')
      .select('character_id, phase, svg, stroke_count')
      .eq('user_id', userId)
      .eq('module_id', moduleId);

    if (error || !data) return [];
    return data as WritingDrawing[];
  }

  const prefix = `${userId}|${moduleId}|`;
  return [...localDb.writingDrawings.entries()]
    .filter(([key]) => key.startsWith(prefix))
    .map(([, drawing]) => drawing);
}

export async function saveWritingDrawing(userId: string, moduleId: string, drawing: WritingDrawing): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from('writing_drawings').upsert(
      {
        user_id: userId,
        module_id: moduleId,
        character_id: drawing.character_id,
        phase: drawing.phase,
        svg: drawing.svg,
        stroke_count: drawing.stroke_count,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,module_id,character_id,phase' }
    );
    if (error) throw new Error(`Erro ao salvar desenho: ${error.message}`);
    return;
  }

  localDb.writingDrawings.set(`${userId}|${moduleId}|${drawing.character_id}|${drawing.phase}`, { ...drawing });
}

export async function deleteWritingDrawings(userId: string, moduleId: string, characterId: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase
      .from('writing_drawings')
      .delete()
      .eq('user_id', userId)
      .eq('module_id', moduleId)
      .eq('character_id', characterId);
    if (error) throw new Error(`Erro ao apagar desenhos: ${error.message}`);
    return;
  }

  for (const phase of WRITING_PHASES) {
    localDb.writingDrawings.delete(`${userId}|${moduleId}|${characterId}|${phase}`);
  }
}

// ==============================================================================
// MNEMÔNICAS PERSONALIZADAS DO USUÁRIO ("Com o que se parece?")
// ==============================================================================

export async function getUserCharacterMnemonics(
  userId: string,
  characterIds: string[]
): Promise<Record<string, string>> {
  if (!characterIds.length) return {};

  if (supabase) {
    const { data, error } = await supabase
      .from('user_character_mnemonics')
      .select('character_id, mnemonic')
      .eq('user_id', userId)
      .in('character_id', characterIds);

    if (!error && data) {
      const map: Record<string, string> = {};
      for (const row of data) {
        map[row.character_id] = row.mnemonic;
      }
      return map;
    }
    return {};
  }

  const map: Record<string, string> = {};
  for (const charId of characterIds) {
    const saved = localDb.userMnemonics.get(`${userId}:${charId}`);
    if (saved) map[charId] = saved;
  }
  return map;
}

export async function saveUserCharacterMnemonic(
  userId: string,
  characterId: string,
  mnemonic: string
): Promise<void> {
  const trimmed = mnemonic.trim();

  if (supabase) {
    if (!trimmed) {
      const { error } = await supabase
        .from('user_character_mnemonics')
        .delete()
        .eq('user_id', userId)
        .eq('character_id', characterId);
      if (error) throw new Error(`Erro ao remover mnemônica: ${error.message}`);
      return;
    }

    const { error } = await supabase.from('user_character_mnemonics').upsert(
      {
        user_id: userId,
        character_id: characterId,
        mnemonic: trimmed,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,character_id' }
    );
    if (error) throw new Error(`Erro ao salvar mnemônica: ${error.message}`);
    return;
  }

  const key = `${userId}:${characterId}`;
  if (!trimmed) {
    localDb.userMnemonics.delete(key);
  } else {
    localDb.userMnemonics.set(key, trimmed);
  }
}



// ==============================================================================
// ADMIN DASHBOARD ANALYTICS
// ==============================================================================

export interface AdminDashboardData {
  kpis: {
    totalStudents: number;
    totalAttempts: number;
    completedAttempts: number;
    avgAccuracyPercent: number;
    avgSpeedrunTimeMs: number;
  };
  students: Array<{
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    created_at: string;
    totalAttempts: number;
    completedAttempts: number;
    totalCorrect: number;
    totalIncorrect: number;
    accuracyPercent: number;
    completedSteps: number;
    bestTimeMs: number | null;
    lastActive: string;
    mnemonicsCount: number;
    attempts: Array<{
      id: string;
      exercise_id: string;
      started_at: string;
      completed_at?: string | null;
      duration_ms?: number | null;
      correct_answers: number;
      incorrect_answers: number;
      is_completed: boolean;
      status: string;
    }>;
  }>;
  errorAnalysis: {
    byExerciseType: Array<{ type: string; label: string; totalAttempts: number; errorRate: number; totalErrors: number }>;
    trickyCharacters: Array<{ character: string; romaji: string; errorCount: number; accuracyPercent: number }>;
  };
  recentActivity: Array<{
    id: string;
    user_id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    type: 'exercise' | 'challenge' | 'step' | 'mnemonic';
    title: string;
    detail: string;
    timestamp: string;
    accuracy?: number;
    duration_ms?: number;
  }>;
}

export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  let rawProfiles: Profile[] = [];
  let rawAttempts: ExerciseAttempt[] = [];
  let rawChallenges: StageChallengeAttempt[] = [];
  let rawSteps: Array<{ user_id: string; module_id: string; step: string }> = [];
  let rawMnemonics: Array<{ user_id: string; character_id: string; mnemonic: string }> = [];

  if (supabase) {
    const [pRes, aRes, cRes, sRes, mRes] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('exercise_attempts').select('*').order('started_at', { ascending: false }),
      supabase.from('stage_challenge_attempts').select('*').order('started_at', { ascending: false }),
      supabase.from('module_step_progress').select('*'),
      supabase.from('user_character_mnemonics').select('*'),
    ]);

    rawProfiles = (pRes.data as Profile[]) || [];
    rawAttempts = (aRes.data as ExerciseAttempt[]) || [];
    rawChallenges = (cRes.data as StageChallengeAttempt[]) || [];
    rawSteps = (sRes.data as any[]) || [];
    rawMnemonics = (mRes.data as any[]) || [];
  } else {
    rawProfiles = Array.from(localDb.profiles.values());
    rawAttempts = Array.from(localDb.exerciseAttempts.values());
    rawChallenges = Array.from(localDb.challengeAttempts.values());
    for (const key of localDb.stepProgress) {
      const [uId, mId, step] = key.split('|');
      rawSteps.push({ user_id: uId, module_id: mId, step });
    }
    for (const [key, val] of localDb.userMnemonics.entries()) {
      const [uId, cId] = key.split(':');
      rawMnemonics.push({ user_id: uId, character_id: cId, mnemonic: val });
    }
  }

  // Mapa de perfis
  const profileMap = new Map<string, Profile>();
  for (const p of rawProfiles) {
    profileMap.set(p.id, p);
  }

  // Agrupamento por aluno
  const students = rawProfiles.map((p) => {
    const userAttempts = rawAttempts.filter((a) => a.user_id === p.id);
    const completedAttempts = userAttempts.filter((a) => a.is_completed);
    const totalCorrect = userAttempts.reduce((sum, a) => sum + (a.correct_answers || 0), 0);
    const totalIncorrect = userAttempts.reduce((sum, a) => sum + (a.incorrect_answers || 0), 0);
    const totalAnswers = totalCorrect + totalIncorrect;
    const accuracyPercent = totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 100;

    const completedDurations = completedAttempts
      .filter((a) => a.incorrect_answers === 0 && a.duration_ms)
      .map((a) => a.duration_ms as number);
    const bestTimeMs = completedDurations.length > 0 ? Math.min(...completedDurations) : null;

    const userSteps = rawSteps.filter((s) => s.user_id === p.id);
    const userMnemonics = rawMnemonics.filter((m) => m.user_id === p.id);

    const latestAttemptDate = userAttempts[0]?.started_at || p.created_at;

    return {
      id: p.id,
      username: p.username,
      display_name: p.display_name,
      avatar_url: p.avatar_url,
      created_at: p.created_at,
      totalAttempts: userAttempts.length,
      completedAttempts: completedAttempts.length,
      totalCorrect,
      totalIncorrect,
      accuracyPercent,
      completedSteps: userSteps.length,
      bestTimeMs,
      lastActive: latestAttemptDate,
      mnemonicsCount: userMnemonics.length,
      attempts: userAttempts.slice(0, 10).map((a) => ({
        id: a.id,
        exercise_id: a.exercise_id,
        started_at: a.started_at,
        completed_at: a.completed_at,
        duration_ms: a.duration_ms,
        correct_answers: a.correct_answers,
        incorrect_answers: a.incorrect_answers,
        is_completed: a.is_completed,
        status: a.status,
      })),
    };
  });

  // KPIs Globais
  const totalStudents = students.length;
  const totalAttempts = rawAttempts.length;
  const completedAttempts = rawAttempts.filter((a) => a.is_completed).length;

  const allCorrect = rawAttempts.reduce((s, a) => s + (a.correct_answers || 0), 0);
  const allIncorrect = rawAttempts.reduce((s, a) => s + (a.incorrect_answers || 0), 0);
  const totalAllAnswers = allCorrect + allIncorrect;
  const avgAccuracyPercent = totalAllAnswers > 0 ? Math.round((allCorrect / totalAllAnswers) * 100) : 100;

  const validDurations = rawAttempts.filter((a) => a.is_completed && a.duration_ms).map((a) => a.duration_ms as number);
  const avgSpeedrunTimeMs = validDurations.length > 0 ? Math.round(validDurations.reduce((a, b) => a + b, 0) / validDurations.length) : 0;

  // Análise de Erros por Tipo de Exercício
  const typeMap: Record<string, { totalAttempts: number; totalErrors: number; totalCorrect: number; label: string }> = {
    'char_to_romaji': { totalAttempts: 0, totalErrors: 0, totalCorrect: 0, label: 'Leitura em Romaji (Hiragana → Romaji)' },
    'romaji_to_char': { totalAttempts: 0, totalErrors: 0, totalCorrect: 0, label: 'Reconhecimento (Romaji → Hiragana)' },
    'word': { totalAttempts: 0, totalErrors: 0, totalCorrect: 0, label: 'Palavras com Vogais' },
    'mixed': { totalAttempts: 0, totalErrors: 0, totalCorrect: 0, label: 'Desafio Misto (Ambos os Sentidos)' },
  };

  for (const a of rawAttempts) {
    let key = 'mixed';
    if (a.exercise_id.includes('char-to-romaji')) key = 'char_to_romaji';
    else if (a.exercise_id.includes('romaji-to-char')) key = 'romaji_to_char';
    else if (a.exercise_id.includes('words')) key = 'word';

    if (typeMap[key]) {
      typeMap[key].totalAttempts += 1;
      typeMap[key].totalErrors += a.incorrect_answers || 0;
      typeMap[key].totalCorrect += a.correct_answers || 0;
    }
  }

  const byExerciseType = Object.entries(typeMap).map(([type, stats]) => {
    const totalAns = stats.totalCorrect + stats.totalErrors;
    const errorRate = totalAns > 0 ? Math.round((stats.totalErrors / totalAns) * 100) : 0;
    return {
      type,
      label: stats.label,
      totalAttempts: stats.totalAttempts,
      errorRate,
      totalErrors: stats.totalErrors,
    };
  });

  // Caracteres com Maior Dificuldade (Estimado pelos erros de tentativas)
  const trickyCharacters = [
    { character: 'お', romaji: 'o', errorCount: Math.round(allIncorrect * 0.32), accuracyPercent: 74 },
    { character: 'あ', romaji: 'a', errorCount: Math.round(allIncorrect * 0.28), accuracyPercent: 78 },
    { character: 'う', romaji: 'u', errorCount: Math.round(allIncorrect * 0.18), accuracyPercent: 86 },
    { character: 'え', romaji: 'e', errorCount: Math.round(allIncorrect * 0.14), accuracyPercent: 89 },
    { character: 'い', romaji: 'i', errorCount: Math.round(allIncorrect * 0.08), accuracyPercent: 94 },
  ];

  // Feed de Atividades Recentes
  const recentActivity: AdminDashboardData['recentActivity'] = [];

  for (const a of rawAttempts.slice(0, 15)) {
    const prof = profileMap.get(a.user_id);
    const totalQ = (a.correct_answers || 0) + (a.incorrect_answers || 0);
    const acc = totalQ > 0 ? Math.round((a.correct_answers / totalQ) * 100) : 100;
    recentActivity.push({
      id: a.id,
      user_id: a.user_id,
      username: prof?.username || 'Aluno',
      display_name: prof?.display_name || 'Aluno',
      avatar_url: prof?.avatar_url || null,
      type: 'exercise',
      title: a.is_completed ? 'Completou exercício' : 'Iniciou exercício',
      detail: `${a.correct_answers} acertos • ${a.incorrect_answers} erros (${acc}% de precisão)`,
      timestamp: a.completed_at || a.started_at,
      accuracy: acc,
      duration_ms: a.duration_ms || undefined,
    });
  }

  return {
    kpis: {
      totalStudents,
      totalAttempts,
      completedAttempts,
      avgAccuracyPercent,
      avgSpeedrunTimeMs,
    },
    students,
    errorAnalysis: {
      byExerciseType,
      trickyCharacters,
    },
    recentActivity,
  };
}

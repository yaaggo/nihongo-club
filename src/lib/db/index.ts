import { cache } from 'react';
import { supabase } from './client';
import {readAllPages} from './pages';
export { supabase } from './client';
import {
  User,
  Profile,
  ExerciseAttempt,
  StageChallengeAttempt,
  ExerciseLeaderboardEntry,
  ChallengeLeaderboardEntry,
  UserRole,
} from '@/types';
import { getInternalEmail } from '@/lib/auth/session';
import crypto from 'crypto';
import { seedDemoLeaderboards } from './demo';
import { CHARACTERS, EXERCISES, MODULES, STAGE_CHALLENGES } from '@/lib/content/data';
import { getJourneySteps } from '@/lib/journey/steps';
import { finalMaxErrors, passesFinal } from '@/lib/journey/pass';
import { isAdministrator } from '@/lib/auth/admin';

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
export const ADM_ID = '00000000-0000-0000-0000-000000000002';
export const TEST_USER_ID = '00000000-0000-0000-0000-000000000003';
export const TEST_ALT_ID = '00000000-0000-0000-0000-000000000004';
export const ADMIN_PASSWORD_HASH =
  'a1b2c3d4e5f67890123456789abcdef0:af4c9f2ff5db7b36e6f3f373a33de35f76ef1c772dc2adc95858b90a7c7bd0e5168b6b88cc18639427ba568fcddc2a4674c178939ce4d8700647ffe152c0bb29||s_adm_0:943ed4425d63e5e521c48499ad9ec241499ea7a13dc97f0360442f2a4ba74b377893f290e8c3bd649cbcd64e43b570201f3d2ea0b63602fa363972d6fd01328f||s_adm_1:a932d891056209af73ad1c613e02504efecaf87511241b95b5ed984cbd11f6562c013630b291c9be438f99e72289e97870fc92173eeb0fbdd295d6ab85bf4d33||s_adm_2:2d639077db95d3bcf3ed72c8555a878d74d66633d1268acb874de3f21268457a8c640475f3dc95543167e1d2bca4a89ef17311626c999317d87e5342475e8238||s_adm_3:30444a6b326f85bb8431f22da51cead8c9ae1c43977a59b5840db46401cd3000c9e5fad579af1d929ba2dec60a9e74aa940d51c6205be7acfb745cd4a1528f15';
export const TEST_PASSWORD_HASH =
  's_tst_0:3c04467b500654f189249323ec96b78fc4eaac2bad4621b4fe51e0afb201d454f98964c0edd06ca30ba88eed04f529d6da575c03d4c2a13db1262ea9818b4dd8||s_tst_1:17446e3f415ff2fe0f17ef6886430cebd81f6db02c4e3cc5a388ed06af33e350fc38d0b256efa9719aab9306813f49dd2e87cbb181694c36a1399f47e9674ce0||s_tst_2:31fb3530c938896e60ac1e4f6b4fbe51a5e9d9ff48126f64085ec20f26ac1468c027c8e633f6148bd17841a117962d57c4f0e5648f80ed75bd158d0aa1b2cb3d||s_tst_3:cbdb365995b1909f7b650df44ab5c1a9034ee9c732a4b0c6d4c470f6bc575efd559b9538b273b7c997bcd57307cf8fb8f911c76be705d3c3dea5a3fc697ad9cd||s_tst_4:9a4670d3f5c4f713a30486fbab6e5c21f91f93ccca1497aa190bcfd0e49a4eeefa43ba8133a16493d3422407e25c6a12f7ed2cea4c4e26fb37a23b07b3e49d2c';

function seedAdminLocal() {
  const now = '2026-01-01T00:00:00.000Z';
  if (!localDb.users.has(ADM_ID)) {
    localDb.users.set(ADM_ID, {
      id: ADM_ID,
      username: 'adm',
      password_hash: ADMIN_PASSWORD_HASH,
      internal_email: 'adm@nihongo.local',
      created_at: now,
      updated_at: now,
    });
    localDb.profiles.set(ADM_ID, {
      id: ADM_ID,
      username: 'adm',
      display_name: 'Admin (Tester)',
      avatar_url: null,
      created_at: now,
      updated_at: now,
    });
  }
  if (!localDb.users.has(TEST_USER_ID)) {
    localDb.users.set(TEST_USER_ID, {
      id: TEST_USER_ID,
      username: 'teste',
      password_hash: TEST_PASSWORD_HASH,
      internal_email: 'teste@nihongo.local',
      created_at: now,
      updated_at: now,
    });
    localDb.profiles.set(TEST_USER_ID, {
      id: TEST_USER_ID,
      username: 'teste',
      display_name: 'Aluno de Teste',
      avatar_url: null,
      created_at: now,
      updated_at: now,
    });
  }
  if (!localDb.users.has(TEST_ALT_ID)) {
    localDb.users.set(TEST_ALT_ID, {
      id: TEST_ALT_ID,
      username: 'test',
      password_hash: TEST_PASSWORD_HASH,
      internal_email: 'test@nihongo.local',
      created_at: now,
      updated_at: now,
    });
    localDb.profiles.set(TEST_ALT_ID, {
      id: TEST_ALT_ID,
      username: 'test',
      display_name: 'Test Student',
      avatar_url: null,
      created_at: now,
      updated_at: now,
    });
  }
  const adminUser = localDb.users.get(ADMIN_ID);
  if (adminUser) {
    adminUser.password_hash = ADMIN_PASSWORD_HASH;
  } else {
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
  }
}
if (!supabase && process.env.NODE_ENV !== 'production') {
  seedAdminLocal();
  // Só no desenvolvimento em memória: LOCAL_ADMIN_PASSWORD (no .env.local, fora do Git) vira a senha da conta "adm" de teste.
  const localPassword = process.env.LOCAL_ADMIN_PASSWORD;
  const adm = localDb.users.get(ADM_ID);
  if (adm && localPassword && localPassword.length >= 12) {
    const salt = crypto.randomBytes(16).toString('hex');
    adm.password_hash = `${salt}:${crypto.scryptSync(localPassword, salt, 64).toString('hex')}`;
  }
}
if (!supabase && process.env.NODE_ENV === 'development') seedDemoLeaderboards(localDb, EXERCISES, STAGE_CHALLENGES);
if (!supabase && process.env.NODE_ENV === 'development') {
  // Disposable local fixtures: record completions in the same store used by the app.
  const completedAt = new Date().toISOString();
  const startedAt = new Date(Date.parse(completedAt) - 120000).toISOString();
  for (const userId of [ADMIN_ID, ADM_ID, TEST_USER_ID]) {
    for (const moduleItem of MODULES.filter(m => m.is_available)) {
      for (const step of getJourneySteps(moduleItem.id)) {
        if (!step.exerciseId) {
          localDb.stepProgress.add(`${userId}|${moduleItem.id}|${step.key}`);
          continue;
        }
        const exercise = EXERCISES.find(e => e.id === step.exerciseId && e.is_available);
        if (!exercise) continue;
        const id = `local-completed-${userId}-${exercise.id}`;
        if (!localDb.exerciseAttempts.has(id)) localDb.exerciseAttempts.set(id, {
          id, user_id: userId, exercise_id: exercise.id, started_at: startedAt, completed_at: completedAt,
          duration_ms: 120000, correct_answers: exercise.question_count, incorrect_answers: 0,
          is_completed: true, status: 'completed',
        });
      }
      for (const character of CHARACTERS.filter(c => c.module_id === moduleItem.id)) {
        for (const phase of WRITING_PHASES) {
          const id = `${userId}|${moduleItem.id}|${character.id}|${phase}`;
          if (!localDb.writingDrawings.has(id)) localDb.writingDrawings.set(id, {
            character_id: character.id, phase, svg: '<svg><path d="M10 10 L20 20" /></svg>',
            stroke_count: character.stroke_count ?? 1,
          });
        }
      }
    }
  }
}

export async function getUserByUsername(username: string): Promise<User | null> {
  const normalized = username.trim().toLowerCase();

  if (supabase) {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('username_normalized', normalized)
      .maybeSingle();

    if (error) throw new Error('Não foi possível consultar a conta.');
    return data as User | null;
  }

  for (const user of localDb.users.values()) {
    if (user.username.toLowerCase() === normalized) {
      return user;
    }
  }
  return null;
}

async function fetchUserById(id: string): Promise<User | null> {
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

// Deduplica a leitura dentro da mesma renderização do servidor (a jornada pergunta se a pessoa é admin várias vezes).
export const getUserById = cache(fetchUserById);

/** Troca o hash da senha de um usuário (a verificação da senha atual é feita pela rota). */
export async function updateUserPassword(id: string, passwordHash: string, expectedHash?: string): Promise<boolean> {
  const now = new Date().toISOString();
  if (supabase) {
    const { data, error } = await supabase.rpc('change_account_password', { p_user_id: id, p_new_hash: passwordHash, p_expected_hash: expectedHash ?? null });
    if (error) throw new Error('Não foi possível salvar a nova senha.');
    return !!data;
  }
  const user = localDb.users.get(id);
  if (!user || (expectedHash !== undefined && user.password_hash !== expectedHash)) return false;
  localDb.users.set(id, { ...user, password_hash: passwordHash, updated_at: now });
  const { revokeSessions } = await import('@/lib/auth/store');
  await revokeSessions(id);
  return true;
}

export class UsernameTakenError extends Error { constructor() { super('Este nome de usuário já está em uso.'); } }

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
    const { data, error } = await supabase.rpc('register_account', { p_username: newUser.username, p_password_hash: passwordHash, p_display_name: newProfile.display_name });
    if (error?.code === '23505') throw new UsernameTakenError();
    if (error || !data) throw new Error('Não foi possível criar a conta.');
    return data as Profile;
  }

  if ([...localDb.users.values()].some(user => user.username.toLowerCase() === username.trim().toLowerCase())) throw new UsernameTakenError();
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

    if(error)throw new Error('Não foi possível carregar o perfil.');
    return data as Profile|null;
  }

  return localDb.profiles.get(id) || null;
}

// Deduplica a leitura dentro da mesma renderização do servidor.
export const getProfileById = cache(fetchProfileById);

export async function updateProfile(
  id: string,
  updates: { display_name?: string; avatar_url?: string; bio?: string; banner_url?: string | null }
): Promise<Profile | null> {
  const now = new Date().toISOString();

  if (supabase) {
    const { data, error } = await supabase
      .from('profiles')
      .update({ ...updates, updated_at: now })
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) throw new Error('Não foi possível salvar seu perfil.');
    return data as Profile | null;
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
  incorrectAnswers: number,
  completedAt = new Date().toISOString()
): Promise<ExerciseAttempt | null> {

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
      .eq('user_id', userId)
      .eq('status', 'in_progress')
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

    if (error) throw new Error(`Não foi possível carregar o ranking: ${error.message}`);
    return (data ?? []) as ExerciseLeaderboardEntry[];
  }

  // Local fallback calculation (per-user best by lowest duration_ms, APENAS tentativas com 0 erros)
  const userBestMap = new Map<string, ExerciseAttempt>();

  for (const att of localDb.exerciseAttempts.values()) {
    // Entra na tabela apenas se não houver erros (100% de acerto)
    if (
      att.exercise_id !== exerciseId ||
      !att.is_completed ||
      att.status !== 'completed' ||
      att.correct_answers <= 0 ||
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
    if (!profile || profile.role === 'teacher') continue;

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

export async function getExerciseLeaderboardBestTime(exerciseId: string): Promise<number | null> {
  if (!supabase) {
    const board = await getExerciseLeaderboard(exerciseId);
    return board.find((entry) => !isAdministrator(entry))?.duration_ms ?? null;
  }
  const { data, error } = await supabase.from('view_exercise_leaderboard')
    .select('duration_ms')
    .eq('exercise_id', exerciseId)
    .not('username', 'ilike', 'adm')
    .order('rank_position')
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Não foi possível carregar o melhor tempo do placar: ${error.message}`);
  return data?.duration_ms ?? null;
}

export async function getUserExerciseCompletion(userId: string, exerciseId: string): Promise<ExerciseAttempt | null> {
  if (supabase) {
    const { data, error } = await supabase.from('exercise_attempts').select('*')
      .eq('user_id', userId).eq('exercise_id', exerciseId).eq('status', 'completed')
      .eq('is_completed', true).eq('incorrect_answers', 0).gt('correct_answers', 0)
      .order('duration_ms').order('completed_at').limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    return data as ExerciseAttempt | null;
  }
  return [...localDb.exerciseAttempts.values()].filter((a) => a.user_id === userId && a.exercise_id === exerciseId && a.is_completed && a.status === 'completed' && a.incorrect_answers === 0 && a.correct_answers > 0)
    .sort((a,b) => (a.duration_ms ?? Infinity) - (b.duration_ms ?? Infinity) || (a.completed_at ?? '').localeCompare(b.completed_at ?? ''))[0] ?? null;
}

export async function hasUserCompletedExercise(userId: string, exerciseId: string): Promise<boolean> {
  const completion = await getUserExerciseCompletion(userId, exerciseId);
  return completion !== null;
}

export async function getUserExerciseBest(userId: string, exerciseId: string): Promise<ExerciseAttempt | null> {
  if (supabase) {
    const { data, error } = await supabase.from('exercise_attempts').select('*')
      .eq('user_id', userId).eq('exercise_id', exerciseId).eq('status', 'completed')
      .eq('is_completed', true).eq('incorrect_answers', 0).gt('correct_answers', 0)
      .order('duration_ms').order('completed_at').limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    return data as ExerciseAttempt | null;
  }
  return [...localDb.exerciseAttempts.values()].filter((a) => a.user_id === userId && a.exercise_id === exerciseId && a.is_completed && a.status === 'completed' && a.incorrect_answers === 0 && a.correct_answers > 0)
    .sort((a,b) => (a.duration_ms ?? Infinity) - (b.duration_ms ?? Infinity) || (a.completed_at ?? '').localeCompare(b.completed_at ?? ''))[0] ?? null;
}

/** Máximo de linhas por página do PostgREST (padrão do Supabase = 1000). */
const PAGE_SIZE = 1000;
const isPerfectAttempt = (a: ExerciseAttempt) => a.is_completed && a.status === 'completed' && a.incorrect_answers === 0 && a.correct_answers > 0;
const byBestTime = (a: ExerciseAttempt, b: ExerciseAttempt) => (a.duration_ms ?? Infinity) - (b.duration_ms ?? Infinity) || (a.completed_at ?? '').localeCompare(b.completed_at ?? '');
async function fetchPerfectBests(userId: string): Promise<Map<string, ExerciseAttempt>> {
  const best = new Map<string, ExerciseAttempt>();
  if (supabase) {
    // Uma consulta (paginada) no lugar de uma por exercício: a tela de módulos chegava a fazer mais de 200.
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase.from('exercise_attempts').select('*')
        .eq('user_id', userId).eq('status', 'completed').eq('is_completed', true).eq('incorrect_answers', 0).gt('correct_answers', 0)
        .order('duration_ms').order('completed_at').order('id').range(from, from + PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      for (const row of (data ?? []) as ExerciseAttempt[]) if (!best.has(row.exercise_id)) best.set(row.exercise_id, row);
      if ((data?.length ?? 0) < PAGE_SIZE) break;
    }
    return best;
  }
  for (const attempt of localDb.exerciseAttempts.values()) {
    if (attempt.user_id !== userId || !isPerfectAttempt(attempt)) continue;
    const current = best.get(attempt.exercise_id);
    if (!current || byBestTime(attempt, current) < 0) best.set(attempt.exercise_id, attempt);
  }
  return best;
}
/** Melhor tentativa sem erros de cada exercício da pessoa (mesma regra de `getUserExerciseBest`), uma consulta por renderização. */
export const getUserPerfectBests = cache(fetchPerfectBests);

/**
 * Desafios finais (exercícios do tipo `mixed`) que a pessoa já APROVOU: pelo menos 90% de acerto (`lib/journey/pass.ts`). Inclui as
 * tentativas perfeitas. Quem passa com erros avança na jornada, mas só tentativas sem erro entram no ranking de tempo
 * (`getUserPerfectBests`, as views de ranking). Uma consulta (paginada) por renderização.
 */
async function fetchPassedFinals(userId: string): Promise<Set<string>> {
  const { getContent } = await import('@/lib/content/repository');
  const finals = new Map((await getContent()).EXERCISES.filter((exercise) => exercise.exercise_type === 'mixed').map((exercise) => [exercise.id, exercise.question_count]));
  const passed = new Set<string>();
  if (!finals.size) return passed;
  const maxErrors = Math.max(...[...finals.values()].map(finalMaxErrors));
  // Sem erros sempre aprova (mesma regra de getUserPerfectBests); com erros, precisa chegar a 90% das questões do exercício.
  const approved = (attempt: Pick<ExerciseAttempt, 'exercise_id' | 'correct_answers' | 'incorrect_answers'>) => attempt.incorrect_answers === 0 || passesFinal(attempt.correct_answers, finals.get(attempt.exercise_id) ?? 0);
  if (supabase) {
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase.from('exercise_attempts').select('exercise_id,correct_answers,incorrect_answers')
        .eq('user_id', userId).eq('status', 'completed').eq('is_completed', true).in('exercise_id', [...finals.keys()])
        .gt('correct_answers', 0).lte('incorrect_answers', maxErrors).order('id').range(from, from + PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      for (const row of data ?? []) if (approved(row)) passed.add(row.exercise_id);
      if ((data?.length ?? 0) < PAGE_SIZE) break;
    }
    return passed;
  }
  for (const attempt of localDb.exerciseAttempts.values()) {
    if (attempt.user_id === userId && attempt.is_completed && attempt.status === 'completed' && attempt.correct_answers > 0 && finals.has(attempt.exercise_id) && approved(attempt)) passed.add(attempt.exercise_id);
  }
  return passed;
}
export const getUserPassedFinals = cache(fetchPassedFinals);

/** Explicit operation-scoped batch; React.cache does not deduplicate Route Handler calls. */
export async function getStoredProgress(userId: string): Promise<Map<string, Set<string>>> {
  const result=new Map<string,Set<string>>();
  const add=(moduleId:string,step:string)=>{ const steps=result.get(moduleId)??new Set<string>();steps.add(step);result.set(moduleId,steps); };
  if(!supabase){
    for(const key of localDb.stepProgress){ const [owner,moduleId,step]=key.split('|');if(owner===userId)add(moduleId,step); }
    return result;
  }
  for(let from=0;;from+=1000){
    const {data,error}=await supabase.from('module_step_progress').select('module_id,step').eq('user_id',userId).order('module_id').order('step').range(from,from+999);
    if(error)throw new Error('Não foi possível carregar o progresso.');
    for(const row of data??[])add(row.module_id as string,row.step as string);
    if((data?.length??0)<1000)break;
  }
  return result;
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
      .eq('user_id', userId)
      .eq('status', 'in_progress')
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

    if (error) throw new Error(`Não foi possível carregar o ranking: ${error.message}`);
    return (data ?? []) as ChallengeLeaderboardEntry[];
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
    if (!profile || profile.role === 'teacher') continue;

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

export async function getUserTop1ExerciseIds(userId: string): Promise<Set<string>> {
  if (supabase) {
    const { data, error } = await supabase
      .from('view_exercise_leaderboard')
      .select('exercise_id')
      .eq('user_id', userId)
      .eq('rank_position', 1);

    if (error) {
      console.error('Falha ao buscar top 1 do usuário:', error.message);
      return new Set();
    }
    return new Set((data ?? []).map((row) => row.exercise_id));
  }

  // Local fallback store
  const top1Set = new Set<string>();
  const { getContent } = await import('@/lib/content/repository');
  const { EXERCISES } = await getContent();
  for (const ex of EXERCISES) {
    const leaderboard = await fetchExerciseLeaderboard(ex.id);
    const topEntry = leaderboard.find((entry) => entry.rank_position === 1);
    if (topEntry && topEntry.user_id === userId) {
      top1Set.add(ex.id);
    }
  }
  return top1Set;
}

export interface AccountRole { id: string; username: string; display_name: string; avatar_url: string | null; role: UserRole; created_at: string }

/** Todas as contas com o cargo de cada uma (painel admin → Cargos). */
export async function listAccountRoles(): Promise<AccountRole[]> {
  if (supabase) {
    const data = await readAllPages<AccountRole>((from,to)=>supabase!.from('profiles').select('id,username,display_name,avatar_url,role,created_at').order('created_at').order('id').range(from,to));
    return (data ?? []).map((row) => ({ ...row, role: row.role === 'teacher' ? 'teacher' : 'student' }) as AccountRole);
  }
  return [...localDb.profiles.values()].map((profile) => ({ id: profile.id, username: profile.username, display_name: profile.display_name, avatar_url: profile.avatar_url, role: profile.role ?? 'student', created_at: profile.created_at }));
}

/**
 * Define o cargo de uma conta. Quem vira professor sai das classificações na hora (as views já o excluem) e perde o bônus do Top 3,
 * por isso o ranking global é recalculado em seguida.
 */
export async function setAccountRole(id: string, role: UserRole): Promise<boolean> {
  if (supabase) {
    const { data, error } = await supabase.from('profiles').update({ role }).eq('id', id).select('id').maybeSingle();
    if (error) throw new Error('Não foi possível alterar o cargo.');
    if (!data) return false;
    const refreshed = await supabase.rpc('refresh_global_rp');
    if (refreshed.error) throw new Error('Cargo alterado, mas não foi possível atualizar o ranking.');
    return true;
  }
  const profile = localDb.profiles.get(id);
  if (!profile) return false;
  localDb.profiles.set(id, { ...profile, role });
  return true;
}

export async function getAllUserStats(userId: string) {
  const exerciseBests: Record<string, { duration_ms: number; correct_answers: number; completed_at: string; is_top_1?: boolean; rank_position?: number }> = {};

  const { getContent } = await import('@/lib/content/repository');
  const { EXERCISES } = await getContent();
  const exIds = EXERCISES.filter((e) => e.is_available).map((e) => e.id);

  const [perfectBests, challengeBest, top1Set] = await Promise.all([
    getUserPerfectBests(userId),
    getUserChallengeBest(userId, 'challenge-hiragana'),
    getUserTop1ExerciseIds(userId),
  ]);
  const passedFinals = await getUserPassedFinals(userId);
  const bests = exIds.map((exId) => perfectBests.get(exId) ?? null);

  exIds.forEach((exId, i) => {
    const best = bests[i];
    if (best && best.duration_ms != null) {
      const isTop1 = top1Set.has(exId);
      exerciseBests[exId] = {
        duration_ms: best.duration_ms,
        correct_answers: best.correct_answers,
        completed_at: best.completed_at || '',
        is_top_1: isTop1,
        rank_position: isTop1 ? 1 : undefined,
      };
    }
  });

  const completedExerciseIds = exIds.filter((exId, i) => bests[i] != null || passedFinals.has(exId));
  return {
    exerciseBests,
    completedExerciseIds,
    top1ExerciseIds: [...top1Set],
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
export type ManualStep = 'learn' | 'writing' | 'words' | 'words_tutorial' | string;

async function fetchAllStoredSteps(userId: string): Promise<Map<string, ManualStep[]>> {
  const byModule = new Map<string, ManualStep[]>();
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase!.from('module_step_progress').select('module_id,step').eq('user_id', userId)
      .order('module_id').order('step').range(from, from + PAGE_SIZE - 1);
    if (error || !data) return new Map();
    for (const row of data) byModule.set(row.module_id, [...(byModule.get(row.module_id) ?? []), row.step as ManualStep]);
    if (data.length < PAGE_SIZE) break;
  }
  return byModule;
}
/** Etapas manuais de todos os módulos da pessoa, uma consulta por renderização (a tela Aprender consultava módulo a módulo). */
const getAllStoredSteps = cache(fetchAllStoredSteps);

export async function getStoredSteps(userId: string, moduleId: string): Promise<ManualStep[]> {
  if (supabase) return [...((await getAllStoredSteps(userId)).get(moduleId) ?? [])];

  const prefix = `${userId}|${moduleId}|`;
  return [...localDb.stepProgress]
    .filter((key) => key.startsWith(prefix))
    .map((key) => key.slice(prefix.length));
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

    if (error) throw new Error(error.message);
    if (!data) return [];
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
    lastActive: string | null;
    mnemonicsCount: number;
    attempts: Array<{
      id: string;
      exercise_id: string;
      exercise_title: string;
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
  let rawSteps: Array<{ user_id: string; module_id: string; step: string }> = [];
  let rawMnemonics: Array<{ user_id: string; character_id: string; mnemonic: string }> = [];
  const attemptTotals = new Map<string, { total_attempts: number; completed_attempts: number }>();

  if (supabase) {
    const [profiles, attempts, steps, mnemonics, totals] = await Promise.all([
      readAllPages<Profile>((from,to)=>supabase!.from('profiles').select('*').order('id').range(from,to)),
      readAllPages<ExerciseAttempt>((from,to)=>supabase!.from('exercise_attempts').select('*')
        .eq('is_completed', true).eq('status', 'completed')
        .order('started_at', { ascending: false }).order('id').range(from,to)),
      readAllPages<{user_id:string;module_id:string;step:string}>((from,to)=>supabase!.from('module_step_progress').select('user_id,module_id,step').order('user_id').order('module_id').order('step').range(from,to)),
      readAllPages<{user_id:string;character_id:string;mnemonic:string}>((from,to)=>supabase!.from('user_character_mnemonics').select('user_id,character_id,mnemonic').order('user_id').order('character_id').range(from,to)),
      readAllPages<{ user_id: string; total_attempts: number; completed_attempts: number }>((from, to) =>
        supabase!.rpc('get_admin_exercise_attempt_totals').order('user_id').range(from, to)),
    ]);
    rawProfiles=profiles;rawAttempts=attempts;rawSteps=steps;rawMnemonics=mnemonics;
    for (const row of totals) attemptTotals.set(row.user_id, row);
  } else {
    rawProfiles = Array.from(localDb.profiles.values());
    rawAttempts = Array.from(localDb.exerciseAttempts.values());
    for (const attempt of rawAttempts) {
      const totals = attemptTotals.get(attempt.user_id) ?? { total_attempts: 0, completed_attempts: 0 };
      totals.total_attempts += 1;
      if (attempt.is_completed && attempt.status === 'completed') totals.completed_attempts += 1;
      attemptTotals.set(attempt.user_id, totals);
    }
    for (const key of localDb.stepProgress) {
      const [uId, mId, step] = key.split('|');
      rawSteps.push({ user_id: uId, module_id: mId, step });
    }
    for (const [key, val] of localDb.userMnemonics.entries()) {
      const [uId, cId] = key.split(':');
      rawMnemonics.push({ user_id: uId, character_id: cId, mnemonic: val });
    }
  }

  const studentProfiles = rawProfiles.filter((p) => !isAdministrator(p) && p.role !== 'teacher');
  const studentIds = new Set(studentProfiles.map((p) => p.id));
  rawAttempts = rawAttempts.filter((a) => a.is_completed && a.status === 'completed' && studentIds.has(a.user_id));
  rawAttempts.sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  const { getContent } = await import('@/lib/content/repository');
  const { EXERCISES } = await getContent();
  // Mapa de perfis
  const profileMap = new Map<string, Profile>();
  for (const p of rawProfiles) {
    profileMap.set(p.id, p);
  }

  // Agrupamento por aluno
  const students = studentProfiles.map((p) => {
    const userAttempts = rawAttempts.filter((a) => a.user_id === p.id);
    const totals = attemptTotals.get(p.id);
    const totalCorrect = userAttempts.reduce((sum, a) => sum + (a.correct_answers || 0), 0);
    const totalIncorrect = userAttempts.reduce((sum, a) => sum + (a.incorrect_answers || 0), 0);
    const totalAnswers = totalCorrect + totalIncorrect;
    const accuracyPercent = totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 0;

    const completedDurations = userAttempts
      .filter((a) => a.incorrect_answers === 0 && a.duration_ms)
      .map((a) => a.duration_ms as number);
    const bestTimeMs = completedDurations.length > 0 ? Math.min(...completedDurations) : null;

    const userSteps = rawSteps.filter((s) => s.user_id === p.id);
    const userMnemonics = rawMnemonics.filter((m) => m.user_id === p.id);

    const latestAttemptDate = userAttempts[0]?.started_at ?? null;

    return {
      id: p.id,
      username: p.username,
      display_name: p.display_name,
      avatar_url: p.avatar_url,
      created_at: p.created_at,
      totalAttempts: totals?.total_attempts ?? 0,
      completedAttempts: totals?.completed_attempts ?? 0,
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
        exercise_title: EXERCISES.find(e => e.id === a.exercise_id)?.title ?? a.exercise_id,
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
  const totalAttempts = students.reduce((sum, student) => sum + student.totalAttempts, 0);
  const completedAttempts = students.reduce((sum, student) => sum + student.completedAttempts, 0);

  const allCorrect = rawAttempts.reduce((s, a) => s + (a.correct_answers || 0), 0);
  const allIncorrect = rawAttempts.reduce((s, a) => s + (a.incorrect_answers || 0), 0);
  const totalAllAnswers = allCorrect + allIncorrect;
  const avgAccuracyPercent = totalAllAnswers > 0 ? Math.round((allCorrect / totalAllAnswers) * 100) : 0;

  const validDurations = rawAttempts.filter((a) => a.duration_ms).map((a) => a.duration_ms as number);
  const avgSpeedrunTimeMs = validDurations.length > 0 ? Math.round(validDurations.reduce((a, b) => a + b, 0) / validDurations.length) : 0;

  // Análise de Erros por Tipo de Exercício
  const typeMap: Record<string, { totalAttempts: number; totalErrors: number; totalCorrect: number; label: string }> = {
    'char_to_romaji': { totalAttempts: 0, totalErrors: 0, totalCorrect: 0, label: 'Leitura em Romaji (Hiragana → Romaji)' },
    'romaji_to_char': { totalAttempts: 0, totalErrors: 0, totalCorrect: 0, label: 'Reconhecimento (Romaji → Hiragana)' },
    'word': { totalAttempts: 0, totalErrors: 0, totalCorrect: 0, label: 'Vocabulário' },
    'mixed': { totalAttempts: 0, totalErrors: 0, totalCorrect: 0, label: 'Desafio Misto (Ambos os Sentidos)' },
  };

  for (const a of rawAttempts) {
    const key = EXERCISES.find((e) => e.id === a.exercise_id)?.exercise_type ?? 'mixed';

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

  // Feed de Atividades Recentes
  const recentActivity: AdminDashboardData['recentActivity'] = [];

  for (const a of rawAttempts.slice(0, 15)) {
    const prof = profileMap.get(a.user_id);
    const totalQ = (a.correct_answers || 0) + (a.incorrect_answers || 0);
    const acc = totalQ > 0 ? Math.round((a.correct_answers / totalQ) * 100) : 0;
    recentActivity.push({
      id: a.id,
      user_id: a.user_id,
      username: prof?.username || 'Aluno',
      display_name: prof?.display_name || 'Aluno',
      avatar_url: prof?.avatar_url || null,
      type: 'exercise',
      title: EXERCISES.find(e => e.id === a.exercise_id)?.title ?? a.exercise_id,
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
    },
    recentActivity,
  };
}

// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { STAGES, MODULES, EXERCISES } from '@/lib/content/data';
import { getJourneySteps } from '@/lib/journey/steps';
import { finalMinCorrect } from '@/lib/journey/pass';

let db: PGlite;
const MODULE = 'hiragana-vogais';
const steps = getJourneySteps(MODULE);
const summit = steps.find((step) => step.key === 'summit')!.exerciseId!;
const summitCount = EXERCISES.find((e) => e.id === summit)!.question_count;
const training = steps.find((step) => step.key === 'questions')!.exerciseId!;
const trainingCount = EXERCISES.find((e) => e.id === training)!.question_count;
let n = 0;
async function player() {
  const name = `final_${++n}`;
  const { rows } = await db.query<{ id: string }>("insert into users(username,password_hash,internal_email) values($1,'x',$2) returning id", [name, `${name}@local.invalid`]);
  await db.query('insert into profiles(id,username,display_name) values($1,$2,$2)', [rows[0].id, name]);
  return rows[0].id;
}
const attempt = (user: string, exercise: string, correct: number, incorrect: number, duration = 10000) => db.query(`insert into exercise_attempts(user_id,exercise_id,is_completed,status,correct_answers,incorrect_answers,duration_ms,completed_at)
  values($1,$2,true,'completed',$3,$4,$5,clock_timestamp())`, [user, exercise, correct, incorrect, duration]);
const events = async (user: string) => (await db.query<{ source_key: string }>("select source_key from rp_events where user_id=$1 and component='fixed' order by source_key", [user])).rows.map((row) => row.source_key);
const completed = async (user: string) => (await db.query('select 1 from rp_module_completions where user_id=$1 and module_id=$2', [user, MODULE])).rows.length === 1;
/** Conclui todas as etapas do módulo, menos o desafio final. */
async function finishEverythingButSummit(user: string) {
  for (const activity of (await db.query<{ step: string; exercise_id: string | null }>('select step,exercise_id from rp_activities where module_id=$1', [MODULE])).rows) {
    if (activity.step === 'summit') continue;
    if (activity.exercise_id) await attempt(user, activity.exercise_id, EXERCISES.find((e) => e.id === activity.exercise_id)!.question_count, 0);
    else await db.query('insert into module_step_progress(user_id,module_id,step) values($1,$2,$3) on conflict do nothing', [user, MODULE, activity.step]);
  }
}

describe('desafio final aprova com 90% (migração 20261107000000)', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    await db.exec(readFileSync('supabase/migrations/20261102120300_initial_schema.sql', 'utf8').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";', ''));
    await db.exec(readFileSync('supabase/migrations/20261102120500_module_step_progress.sql', 'utf8'));
    await db.exec(`alter table characters add column stroke_count integer;
      alter table stage_challenges add column time_limit_ms integer;
      create table words(id text primary key,module_id text references modules(id),kana text,romaji text,meaning text,aliases text[],kanji text,example jsonb);
      create table module_journey_configs(module_id text primary key,steps jsonb not null,bonus_coords jsonb);`);
    for (const s of STAGES) await db.query('insert into stages(id,slug,title,order_index,is_available) values($1,$2,$3,$4,$5)', [s.id, s.slug, s.title, s.order_index, s.is_available]);
    for (const m of MODULES) await db.query('insert into modules(id,stage_id,slug,title,order_index,is_available) values($1,$2,$3,$4,$5,$6)', [m.id, m.stage_id, m.slug, m.title, m.order_index, m.is_available]);
    for (const e of EXERCISES) await db.query('insert into exercises(id,module_id,slug,title,exercise_type,question_count,order_index,is_available) values($1,$2,$3,$4,$5,$6,$7,$8)', [e.id, e.module_id, e.slug, e.title, e.exercise_type, e.question_count, e.order_index, e.is_available]);
    for (const id of ['hiragana-vogais', 'hiragana-linha-k']) await db.query('insert into module_journey_configs(module_id,steps) values($1,$2)', [id, JSON.stringify(getJourneySteps(id))]);
    for (const file of ['20261104110106_competitive_ranking', '20261104115007_module_review_retention', '20261104131903_contested_module_records', '20261106200000_ranking_requires_rp', '20261106230000_teacher_role', '20261107000000_final_pass_90'])
      await db.exec(readFileSync(`supabase/migrations/${file}.sql`, 'utf8'));
  }, 90000);
  afterAll(async () => { await db?.close(); });

  it('o mínimo de acertos é 90% arredondado para cima', () => {
    expect(finalMinCorrect(summitCount)).toBe(Math.ceil(summitCount * 0.9));
  });
  it('90% no desafio final ganha o RP do desafio final', async () => {
    const user = await player();
    await attempt(user, summit, finalMinCorrect(summitCount), summitCount - finalMinCorrect(summitCount));
    expect(await events(user)).toContain(`activity:${MODULE}:summit`);
  });
  it('um acerto a menos que 90% não ganha nada', async () => {
    const user = await player();
    await attempt(user, summit, finalMinCorrect(summitCount) - 1, summitCount - finalMinCorrect(summitCount) + 1);
    expect(await events(user)).toEqual([]);
  });
  it('as etapas de treino continuam exigindo 100%', async () => {
    const user = await player();
    await attempt(user, training, trainingCount - 1, 1);
    expect(await events(user)).toEqual([]);
    await attempt(user, training, trainingCount, 0);
    expect(await events(user)).toEqual([`activity:${MODULE}:questions`]);
  });
  it('terminar o módulo com 90% no final conclui o módulo e paga o bônus uma única vez, mesmo se repetir com 100% depois', async () => {
    const user = await player();
    await finishEverythingButSummit(user);
    expect(await completed(user)).toBe(false);
    await attempt(user, summit, finalMinCorrect(summitCount), summitCount - finalMinCorrect(summitCount));
    expect(await completed(user)).toBe(true);
    const before = await events(user);
    expect(before).toContain(`module:${MODULE}`);
    await attempt(user, summit, summitCount, 0);
    expect(await events(user)).toEqual(before);
    const total = (await db.query<{ fixed_earned: number }>('select fixed_earned from rp_accounts where user_id=$1', [user])).rows[0].fixed_earned;
    expect(total).toBe(150);
  });
  it('o ranking de tempo continua exigindo 100%: a tentativa com 90% não entra', async () => {
    const user = await player();
    await attempt(user, summit, finalMinCorrect(summitCount), summitCount - finalMinCorrect(summitCount), 1000);
    expect((await db.query('select 1 from view_exercise_leaderboard where user_id=$1 and exercise_id=$2', [user, summit])).rows).toHaveLength(0);
    await attempt(user, summit, summitCount, 0, 50000);
    expect((await db.query('select 1 from view_exercise_leaderboard where user_id=$1 and exercise_id=$2', [user, summit])).rows).toHaveLength(1);
  });
  it('quem fez 90% antes da migração recebe o RP que faltava ao reaplicar (idempotente)', async () => {
    const user = await player();
    await db.exec('alter table exercise_attempts disable trigger user');   // simula uma tentativa gravada sem o gatilho novo
    await attempt(user, summit, finalMinCorrect(summitCount), summitCount - finalMinCorrect(summitCount));
    await db.exec('alter table exercise_attempts enable trigger user');
    await db.exec(readFileSync('supabase/migrations/20261107000000_final_pass_90.sql', 'utf8'));
    expect(await events(user)).toContain(`activity:${MODULE}:summit`);
    const once = await events(user);
    await db.exec(readFileSync('supabase/migrations/20261107000000_final_pass_90.sql', 'utf8'));
    expect(await events(user)).toEqual(once);
  });
});

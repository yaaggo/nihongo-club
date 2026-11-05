// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { STAGES, MODULES, EXERCISES } from '@/lib/content/data';
import { getJourneySteps } from '@/lib/journey/steps';
import { KANA_REWARDS, TRACKS } from '../config';

const migration = readFileSync('supabase/migrations/20261104110106_competitive_ranking.sql', 'utf8');
let db: PGlite;
let sequence = 0;
async function player(name = `player_${++sequence}`) {
  const { rows } = await db.query<{ id: string }>('insert into users(username,password_hash,internal_email) values($1::text,\'test\',$1::text||\'@test.invalid\') returning id', [name]);
  const id = rows[0].id;
  await db.query('insert into profiles(id,username,display_name) values($1,$2,$2)', [id, name]);
  return id;
}
async function account(id: string) {
  return (await db.query<{ fixed_earned: number; total_rp: number; global_bonus: number; records: number }>('select * from rp_accounts where user_id=$1', [id])).rows[0];
}
async function step(id: string, key: string, module = 'hiragana-vogais') {
  await db.query('insert into module_step_progress(user_id,module_id,step) values($1,$2,$3) on conflict do nothing', [id, module, key]);
}
async function finish(id: string, key = 'questions', duration = 10000, errors = 0) {
  const exercise = getJourneySteps().find((s) => s.key === key)!.exerciseId!;
  const count = EXERCISES.find((e) => e.id === exercise)!.question_count;
  return (await db.query<{ id: string }>(`insert into exercise_attempts(user_id,exercise_id,is_completed,status,correct_answers,incorrect_answers,duration_ms,completed_at)
    values($1,$2,true,'completed',$3,$4,$5,clock_timestamp()) returning id`, [id, exercise, count - errors, errors, duration])).rows[0].id;
}

describe('ranking migration on PostgreSQL', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    await db.exec(readFileSync('supabase/migrations/20261102120300_initial_schema.sql', 'utf8').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";', ''));
    await db.exec(readFileSync('supabase/migrations/20261102120500_module_step_progress.sql', 'utf8'));
    await db.exec("create table module_journey_configs(module_id text primary key,steps jsonb not null);");
    for (const s of STAGES) await db.query('insert into stages(id,slug,title,order_index,is_available) values($1,$2,$3,$4,$5)', [s.id,s.slug,s.title,s.order_index,s.is_available]);
    for (const m of MODULES) await db.query('insert into modules(id,stage_id,slug,title,order_index,is_available) values($1,$2,$3,$4,$5,$6)', [m.id,m.stage_id,m.slug,m.title,m.order_index,m.is_available]);
    for (const e of EXERCISES) await db.query('insert into exercises(id,module_id,slug,title,exercise_type,question_count,order_index,is_available) values($1,$2,$3,$4,$5,$6,$7,$8)', [e.id,e.module_id,e.slug,e.title,e.exercise_type,e.question_count,e.order_index,e.is_available]);
    for (const id of ['hiragana-vogais','hiragana-linha-k']) await db.query('insert into module_journey_configs values($1,$2)', [id,JSON.stringify(getJourneySteps(id))]);
    // Existing real progress must be credited by the migration, once.
    const existing = await player('existing');
    await step(existing, 'learn');
    await db.exec(migration);
    await db.exec(readFileSync('supabase/migrations/20261104131903_contested_module_records.sql', 'utf8'));
    expect((await account(existing)).fixed_earned).toBe(5);
    await db.query('select sync_module_rp($1,\'hiragana-vogais\')', [existing]);
    expect((await account(existing)).fixed_earned).toBe(5);
  }, 60000);
  afterAll(async () => { await db?.close(); });

  it('starts at zero and awards no Top 3 bonus before earning RP', async () => {
    const id = await player();
    expect(await account(id)).toMatchObject({ fixed_earned: 0, total_rp: 0, global_bonus: 0 });
  });
  it('awards once for manual steps, ignores arbitrary keys and survives concurrent duplicate requests', async () => {
    const id = await player();
    await Promise.all(Array.from({ length: 8 }, () => step(id, 'learn')));
    await step(id, 'fake_reward');
    expect((await account(id)).fixed_earned).toBe(5);
    expect((await db.query('select * from rp_events where user_id=$1 and component=\'fixed\'', [id])).rows).toHaveLength(1);
  });
  it('requires a complete valid attempt, grants no RP for replay, and completes a module once', async () => {
    const id = await player();
    await finish(id, 'questions', 10000, 1);
    expect((await account(id)).fixed_earned).toBe(0);
    // Stored exercise keys cannot substitute validated attempts.
    await step(id, 'questions');
    expect((await account(id)).fixed_earned).toBe(0);
    await finish(id);
    await finish(id);
    expect((await account(id)).fixed_earned).toBe(15);
    for (const key of ['learn', 'writing', 'words']) await step(id, key);
    for (const key of ['romaji', 'words_speedrun', 'summit']) await finish(id, key);
    expect((await account(id)).fixed_earned).toBe(150);
    await Promise.all(Array.from({ length: 4 }, () => db.query('select sync_module_rp($1,\'hiragana-vogais\')', [id])));
    expect((await account(id)).fixed_earned).toBe(150);
    expect((await db.query('select * from rp_module_completions where user_id=$1', [id])).rows).toHaveLength(1);
  });
  it('does not award unavailable modules and keeps track budgets synchronized', async () => {
    const id = await player();
    await step(id, 'learn', 'hiragana-linha-s');
    expect((await account(id)).fixed_earned).toBe(0);
    const tracks = (await db.query<{ id: string; planned_modules: number; module_budget: number }>('select * from rp_tracks')).rows;
    // A migração de submódulos de Dakuten eleva Hiragana para 16 (ver dakuten-family-persistence.test.ts).
    for (const track of TRACKS) expect(tracks.find((t) => t.id === track.id)).toMatchObject({ planned_modules: track.id === 'hiragana' ? 12 : track.modules, module_budget: track.budget });
    const activities = (await db.query<{ step: string; amount: number }>("select * from rp_activities where module_id='hiragana-vogais'")).rows;
    expect(Object.fromEntries(activities.map((a) => [a.step,a.amount]))).toEqual(KANA_REWARDS);
  });
  it('uses base RP for Top 3, revokes old bonuses, audits all changes and paginates personal position', async () => {
    for (let i = 0; i < 12; i++) await player();
    await db.query('select refresh_global_rp()');
    const rows = (await db.query<{ user_id: string; base_rp: number; total_rp: number; global_bonus: number }>('select * from view_global_ranking order by rank_position')).rows;
    expect(rows.slice(0,3).map((r) => r.global_bonus)).toEqual([500,350,200]);
    expect(rows.slice(3).every((r) => r.global_bonus === 0)).toBe(true);
    for (const r of rows) expect(r.total_rp).toBe(r.base_rp + r.global_bonus);
    const outside = rows.at(-1)!.user_id;
    const snapshot = (await db.query<{ snapshot: { entries: unknown[]; personal: { user_id: string; rank_position: number }; total: number } }>('select get_global_ranking($1,2) snapshot', [outside])).rows[0].snapshot;
    expect(snapshot.entries).toHaveLength(Math.min(10, snapshot.total - 10));
    expect(snapshot.personal.user_id).toBe(outside);
    expect(Number(snapshot.personal.rank_position)).toBeGreaterThan(10);
    expect((await db.query('select * from rp_events where component=\'global\' and delta<0')).rows.length).toBeGreaterThan(0);
    const differences = (await db.query('select a.user_id from rp_accounts a where a.total_rp<>(select coalesce(sum(delta),0) from rp_events e where e.user_id=a.user_id)')).rows;
    expect(differences).toHaveLength(0);
  });
  it('has deterministic ties, no administrator participants and no private profile fields', async () => {
    const admin = await player('admin');
    await step(admin, 'learn');
    expect((await account(admin)).fixed_earned).toBe(0);
    expect((await db.query('select * from view_global_ranking where user_id=$1', [admin])).rows).toHaveLength(0);
    const result = (await db.query<{ snapshot: { personal: Record<string,unknown> } }>('select get_global_ranking($1,1) snapshot', [admin])).rows[0].snapshot;
    expect(result.personal).toBeNull();
    const order1 = await db.query('select user_id from view_global_ranking order by rank_position');
    const order2 = await db.query('select user_id from view_global_ranking order by rank_position');
    expect(order1.rows).toEqual(order2.rows);
  });
  it('keeps unverified records disabled; transfers a verified record atomically and keeps the first tie', async () => {
    const a = await player(), b = await player();
    const first = await finish(a, 'questions', 12000);
    const faster = await finish(b, 'questions', 10000);
    const tie = await finish(a, 'questions', 10000);
    const board = 'exercise:ex-hiragana-vowels-char-to-romaji';
    for (const id of [first,faster,tie]) await db.query('insert into rp_record_candidates(attempt_id,board_id) values($1,$2)', [id,board]);
    expect((await db.query<{ ok: boolean }>('select claim_rp_record($1) ok', [first])).rows[0].ok).toBe(false);
    await db.query('update rp_record_candidates set verified=true where board_id=$1', [board]);
    expect((await db.query<{ ok: boolean }>('select claim_rp_record($1) ok', [first])).rows[0].ok).toBe(false);
    // Only this isolated database enables a board; production migration keeps all disabled.
    await db.query('update rp_record_boards set enabled=true where id=$1', [board]);
    expect((await db.query<{ ok: boolean }>('select claim_rp_record($1) ok', [first])).rows[0].ok).toBe(true);
    expect((await account(a)).records).toBe(20);
    await db.query('select claim_rp_record($1)', [faster]);
    expect((await account(a)).records).toBe(0);
    expect((await account(b)).records).toBe(20);
    expect((await db.query<{ ok: boolean }>('select claim_rp_record($1) ok', [tie])).rows[0].ok).toBe(false);
    expect((await db.query<{ ok: boolean }>('select claim_rp_record($1) ok', [faster])).rows[0].ok).toBe(false);
  });
  it('rejects browser mutations, reward functions and private ranking access for both public roles', async () => {
    for (const role of ['anon','authenticated']) {
      await db.exec(`set role ${role}`);
      for (const query of ['update rp_accounts set fixed_earned=9999', 'select sync_module_rp(gen_random_uuid(),\'hiragana-vogais\')', 'select * from rp_events', 'select get_global_ranking(gen_random_uuid(),1)', 'select claim_rp_record(gen_random_uuid())', "select rp_record_participant_count('fake')", 'select reconcile_uncontested_rp_records()']) {
        await expect(db.query(query)).rejects.toThrow(/permission denied/);
      }
      await db.exec('reset role');
    }
  });
  it('requires two distinct valid players on the same board and withdraws just record RP if the dispute ends', async () => {
    const exercise = 'ex-two-player-gate';
    const board = `exercise:${exercise}`;
    await db.query("insert into exercises(id,module_id,slug,title,exercise_type,question_count,order_index,is_available) values($1,'hiragana-linha-k','two-player','Teste','mixed',10,8,true)",[exercise]);
    await db.query('insert into rp_record_boards(id,exercise_id,reward,enabled) values($1,$2,20,true)',[board,exercise]);
    const a = await player(), b = await player();
    const attempt = async (id: string, errors = 0) => (await db.query<{id:string}>(`insert into exercise_attempts(user_id,exercise_id,is_completed,status,correct_answers,incorrect_answers,duration_ms,completed_at)
      values($1,$2,true,'completed',$3,$4,10000,clock_timestamp()) returning id`,[id,exercise,10-errors,errors])).rows[0].id;
    const first = await attempt(a);
    await attempt(a);
    await db.query('insert into rp_record_candidates(attempt_id,board_id,verified) values($1,$2,true)',[first,board]);
    const claim = async () => (await db.query<{ok:boolean}>('select claim_rp_record($1) ok',[first])).rows[0].ok;
    expect(await claim()).toBe(false);
    await attempt(await player('adm'));
    expect(await claim()).toBe(false);
    await attempt(b,1);
    expect(await claim()).toBe(false);
    const rival = await attempt(b);
    expect(await claim()).toBe(true);
    expect((await account(a)).records).toBe(20);
    expect(await claim()).toBe(false);
    const fixed = (await account(a)).fixed_earned;
    await db.query('update exercise_attempts set incorrect_answers=1,correct_answers=9 where id=$1',[rival]);
    expect((await account(a)).records).toBe(0);
    expect((await account(a)).fixed_earned).toBe(fixed);
    expect((await db.query('select * from rp_records where board_id=$1',[board])).rows).toHaveLength(0);
    expect((await db.query<{sum:number}>("select sum(delta)::integer from rp_events where user_id=$1 and component='record'",[a])).rows[0].sum).toBe(0);
    await attempt(b);
    expect(await claim()).toBe(true);
    expect((await account(a)).records).toBe(20);
  });
});

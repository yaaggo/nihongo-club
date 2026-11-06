// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { STAGES, MODULES, EXERCISES } from '@/lib/content/data';
import { getJourneySteps } from '@/lib/journey/steps';

let db: PGlite;
const ids = { student: '00000000-0000-4000-8000-0000000000a1', other: '00000000-0000-4000-8000-0000000000b2', teacher: '00000000-0000-4000-8000-0000000000c3' };
const exercise = getJourneySteps('hiragana-vogais').find((step) => step.key === 'questions')!.exerciseId!;
const questions = EXERCISES.find((e) => e.id === exercise)!.question_count;
const ranking = async (user: string) => (await db.query<{ s: { entries: { user_id: string }[]; personal: { rank_position: number | null } | null; total: number } }>('select public.get_global_ranking($1,1) s', [user])).rows[0].s;
const account = async (user: string) => (await db.query<{ fixed_earned: number; global_bonus: number }>('select fixed_earned,global_bonus from rp_accounts where user_id=$1', [user])).rows[0];
const perfect = (user: string, duration: number) => db.query(`insert into exercise_attempts(user_id,exercise_id,is_completed,status,correct_answers,incorrect_answers,duration_ms,completed_at)
  values($1,$2,true,'completed',$3,0,$4,clock_timestamp())`, [user, exercise, questions, duration]);

describe('cargo de professor (migração 20261106230000)', () => {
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
    for (const file of ['20261104110106_competitive_ranking', '20261104115007_module_review_retention', '20261104131903_contested_module_records', '20261106200000_ranking_requires_rp', '20261106230000_teacher_role'])
      await db.exec(readFileSync(`supabase/migrations/${file}.sql`, 'utf8'));
    for (const [key, id] of Object.entries(ids)) {
      await db.query("insert into users(id,username,password_hash,internal_email) values($1,$2,'x',$3)", [id, `role_${key}`, `${key}@local.invalid`]);
      await db.query('insert into profiles(id,username,display_name) values($1,$2,$2)', [id, `role_${key}`]);
    }
    await db.query("update profiles set role='teacher' where id=$1", [ids.teacher]);
  }, 90000);
  afterAll(async () => { await db?.close(); });

  it('o cargo padrão é aluno e só existem os cargos aluno e professor', async () => {
    expect((await db.query<{ role: string }>('select role from profiles where id=$1', [ids.student])).rows[0].role).toBe('student');
    await expect(db.query("update profiles set role='dono' where id=$1", [ids.student])).rejects.toThrow();
  });
  it('o professor não ganha RP ao concluir etapas, mas o aluno ganha', async () => {
    for (const user of [ids.student, ids.teacher]) await db.query("insert into module_step_progress(user_id,module_id,step) values($1,'hiragana-vogais','learn')", [user]);
    expect((await account(ids.student)).fixed_earned).toBeGreaterThan(0);
    expect((await account(ids.teacher)).fixed_earned).toBe(0);
  });
  it('o professor não aparece na classificação global nem tem posição; o aluno aparece', async () => {
    await db.exec('select public.refresh_global_rp()');
    const result = await ranking(ids.other);
    expect(result.entries.map((entry) => entry.user_id)).toEqual([ids.student]);
    expect(result.total).toBe(1);
    expect((await ranking(ids.teacher)).personal).toBeNull();           // nem a própria consulta o coloca na tabela
    expect((await ranking(ids.student)).personal?.rank_position).toBe(1);
  });
  it('o professor nunca recebe o bônus do Top 3', async () => {
    await db.query('update rp_accounts set fixed_earned=5000 where user_id=$1', [ids.teacher]);   // mesmo com muitos pontos
    await db.exec('select public.refresh_global_rp()');
    expect((await account(ids.teacher)).global_bonus).toBe(0);
    expect((await account(ids.student)).global_bonus).toBe(500);
  });
  it('as tentativas do professor ficam fora do ranking do exercício; as do aluno entram', async () => {
    await perfect(ids.teacher, 3000); await perfect(ids.student, 9000);
    const rows = (await db.query<{ user_id: string; rank_position: number }>('select user_id,rank_position from view_exercise_leaderboard where exercise_id=$1 order by rank_position', [exercise])).rows;
    expect(rows).toEqual([{ user_id: ids.student, rank_position: 1 }]);   // o professor foi mais rápido, mas não conta
  });
  it('um aluno promovido a professor sai do ranking na hora; ao voltar a aluno, volta', async () => {
    await db.query("update profiles set role='teacher' where id=$1", [ids.student]);
    await db.exec('select public.refresh_global_rp()');
    expect((await ranking(ids.other)).total).toBe(0);
    expect((await account(ids.student)).global_bonus).toBe(0);
    await db.query("update profiles set role='student' where id=$1", [ids.student]);
    await db.exec('select public.refresh_global_rp()');
    expect((await ranking(ids.other)).total).toBe(1);
  });
  it('recordes de RP também ignoram professores', async () => {
    const count = (await db.query<{ n: number }>('select public.rp_record_participant_count(b.id) n from rp_record_boards b where b.exercise_id=$1', [exercise])).rows[0].n;
    expect(count).toBe(1);                                              // só o aluno conta como participante
  });
});

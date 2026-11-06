// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { STAGES, MODULES, EXERCISES } from '@/lib/content/data';
import { getJourneySteps } from '@/lib/journey/steps';

let db: PGlite;
const ids = { a: '00000000-0000-4000-8000-0000000000a1', b: '00000000-0000-4000-8000-0000000000b2', c: '00000000-0000-4000-8000-0000000000c3', d: '00000000-0000-4000-8000-0000000000d4' };
type Snapshot = { entries: { user_id: string; rank_position: number }[]; personal: { rank_position: number | null; total_rp: number } | null; total: number };
const snapshot = async (user: string, page = 1) => (await db.query<{ s: Snapshot }>('select public.get_global_ranking($1,$2) s', [user, page])).rows[0].s;

describe('ranking global exige pelo menos 1 RP', () => {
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
    await db.exec(readFileSync('supabase/migrations/20261104110106_competitive_ranking.sql', 'utf8'));
    await db.exec(readFileSync('supabase/migrations/20261104115007_module_review_retention.sql', 'utf8'));
    await db.exec(readFileSync('supabase/migrations/20261106200000_ranking_requires_rp.sql', 'utf8'));
    for (const [key, id] of Object.entries(ids)) {
      await db.query("insert into users(id,username,password_hash,internal_email) values($1,$2,'x',$3)", [id, `rank_${key}`, `${key}@local.invalid`]);
      await db.query("insert into profiles(id,username,display_name) values($1,$2,$3)", [id, `rank_${key}`, `Jogador ${key}`]);
    }
  }, 60000);
  afterAll(async () => { await db?.close(); });

  it('com todos em zero ninguém aparece na classificação, mas cada um consulta o próprio estado', async () => {
    const result = await snapshot(ids.a);
    expect(result.total).toBe(0);
    expect(result.entries).toEqual([]);
    expect(result.personal).toMatchObject({ rank_position: null, total_rp: 0 });
  });
  it('quem pontua entra; os demais seguem fora e as posições só contam os elegíveis', async () => {
    await db.query('update rp_accounts set fixed_earned=20 where user_id=$1', [ids.a]);
    await db.query('update rp_accounts set fixed_earned=5 where user_id=$1', [ids.b]);
    await db.exec('select public.refresh_global_rp()');
    const result = await snapshot(ids.c);
    expect(result.total).toBe(2);
    expect(result.entries.map((e) => [e.user_id, e.rank_position])).toEqual([[ids.a, 1], [ids.b, 2]]);
    expect(result.personal).toMatchObject({ rank_position: null, total_rp: 0 });
    expect((await snapshot(ids.b)).personal).toMatchObject({ rank_position: 2 });
  });
  it('o bônus do Top 3 só vai para quem tem RP', async () => {
    const bonus = (await db.query<{ user_id: string; global_bonus: number }>('select user_id,global_bonus from rp_accounts where user_id in ($1,$2,$3,$4) order by global_bonus desc', Object.values(ids))).rows;
    expect(bonus.filter((row) => row.global_bonus > 0).map((row) => row.user_id).sort()).toEqual([ids.a, ids.b].sort());
    expect(bonus.find((row) => row.user_id === ids.c)!.global_bonus).toBe(0);
  });
  it('a tabela de elo visto é privada', async () => {
    await db.exec('set role anon');
    await expect(db.query('select * from profile_rank_seen')).rejects.toThrow();
    await db.exec('reset role');
  });
});

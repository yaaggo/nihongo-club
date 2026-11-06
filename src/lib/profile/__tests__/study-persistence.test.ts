// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { creditedSeconds } from '../study';

let db: PGlite;
const user = '00000000-0000-4000-8000-000000000777';
const record = async (seconds: number | null) => Number((await db.query<{ v: number }>('select public.record_study_time($1,$2) v', [user, seconds])).rows[0].v);
const totals = async () => (await db.query<{ v: { total: number; today: number } }>('select public.get_study_seconds($1) v', [user])).rows[0].v;
const backdate = (seconds: number) => db.query(`update profile_study_cursor set last_tick_at=now()-($2 || ' seconds')::interval where user_id=$1`, [user, String(seconds)]);

describe('Tempo de estudo no PostgreSQL', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    await db.exec(readFileSync('supabase/migrations/20261102120300_initial_schema.sql', 'utf8').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";', ''));
    await db.exec(readFileSync('supabase/migrations/20261106150000_study_time.sql', 'utf8'));
    await db.query("insert into users(id,username,password_hash,internal_email) values($1,'study_tester','x','study@local.invalid')", [user]);
    await db.query("insert into profiles(id,username,display_name) values($1,'study_tester','Estudo')", [user]);
  }, 60000);
  afterAll(async () => { await db?.close(); });

  it('começa em zero', async () => { expect(await totals()).toEqual({ total: 0, today: 0 }); });
  it('o primeiro envio vale no máximo 60 s, igual à regra do código', async () => {
    expect(await record(100)).toBe(creditedSeconds(100, null));
    expect(await totals()).toEqual({ total: 60, today: 60 });
  });
  it('envios em sequência rápida não inflam o total (limitado ao tempo real)', async () => {
    const credit = await record(120);
    expect(credit).toBeLessThanOrEqual(3);
    expect((await totals()).total).toBe(60 + credit);
  });
  it('um minuto depois, aceita o minuto inteiro; mais que isso, só o que passou', async () => {
    await backdate(60);
    expect(await record(60)).toBe(creditedSeconds(60, 60));
    await backdate(30);
    const credit = await record(125);   // o relógio do banco avança alguns ms: aceita o arredondamento para cima
    expect(credit).toBeGreaterThanOrEqual(creditedSeconds(125, 30));
    expect(credit).toBeLessThanOrEqual(creditedSeconds(125, 31));
  });
  it('ignora zero, negativo e nulo, sem criar linhas inúteis', async () => {
    const before = (await db.query('select * from profile_study_days')).rows;
    await backdate(100);
    expect(await record(0)).toBe(0);
    await backdate(100);
    expect(await record(-30)).toBe(0);
    await backdate(100);
    expect(await record(null)).toBe(0);
    expect((await db.query('select * from profile_study_days')).rows).toEqual(before);
  });
  it('acumula num único registro por dia e nunca passa de 125 s por envio', async () => {
    await backdate(100000);
    expect(await record(99999)).toBe(125);
    expect((await db.query('select * from profile_study_days where user_id=$1', [user])).rows).toHaveLength(1);
  });
  it('é privado: papéis públicos não leem tabelas nem funções', async () => {
    await db.exec('set role anon');
    await expect(db.query('select * from profile_study_days')).rejects.toThrow();
    await expect(db.query('select public.get_study_seconds($1)', [user])).rejects.toThrow();
    await expect(db.query('select public.record_study_time($1,60)', [user])).rejects.toThrow();
    await db.exec('reset role');
  });
});

// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let db: PGlite;
const migration = readFileSync('supabase/migrations/20261105003738_synchronous_duels.sql', 'utf8');
const ids = ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'];
describe('private duel coordinator on PostgreSQL', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls; create table users(id uuid primary key);');
    await db.query('insert into users values($1),($2)', ids);
    await db.exec(migration);
  }, 60_000);
  afterAll(async () => { await db?.close(); });
  async function read() { return (await db.query<{ state: { version: number; now: number; state: unknown } }>('select read_duel_state() as state')).rows[0].state; }
  async function commit(version: number, state: unknown) { return (await db.query<{ ok: boolean }>('select commit_duel_state($1,$2) as ok', [version, JSON.stringify(state)])).rows[0].ok; }
  it('uses the database clock and rejects stale concurrent writes', async () => {
    const current = await read(); expect(Math.abs(current.now - Date.now())).toBeLessThan(5000);
    const results = await Promise.all([commit(current.version, { queue: [], matches: [] }), commit(current.version, { queue: [], matches: [] })]);
    expect(results.filter(Boolean)).toHaveLength(1); expect((await read()).version).toBe(current.version + 1);
  });
  it('archives terminal results once in the same commit, without touching RP', async () => {
    const match = { id: '00000000-0000-4000-8000-000000000010', phase: 'finished', winner: ids[0], players: ids.map(id => ({ id })), finishedAt: Date.now() };
    for (let i = 0; i < 2; i++) { const current = await read(); expect(await commit(current.version, { queue: [], matches: [match] })).toBe(true); }
    const rows = (await db.query<{ winner_id: string }>('select * from duel_results')).rows;
    expect(rows).toHaveLength(1); expect(rows[0].winner_id).toBe(ids[0]);
    expect((await db.query("select table_name from information_schema.tables where table_name like 'rp_%'")).rows).toHaveLength(0);
  });
  it('revokes both direct table access and RPC execution from browser roles', async () => {
    for (const role of ['anon', 'authenticated']) {
      const result = (await db.query<{ table_access: boolean; rpc_access: boolean }>("select has_table_privilege($1,'duel_coordinator','select') as table_access,has_function_privilege($1,'read_duel_state()','execute') as rpc_access", [role])).rows[0];
      expect(result).toEqual({ table_access: false, rpc_access: false });
    }
    expect((await db.query<{ enabled: boolean }>("select relrowsecurity as enabled from pg_class where relname='duel_results'")).rows[0].enabled).toBe(true);
    await db.exec('set role service_role');
    expect((await read()).version).toBeGreaterThan(0);
    await db.exec('reset role');
  });
});

import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

describe('migration dos quadros', () => {
  let db: PGlite;
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create table public.profiles (id uuid primary key default gen_random_uuid());`);
    await db.exec(readFileSync('supabase/migrations/20261107030000_boards.sql', 'utf8'));
  }, 60000);
  afterAll(async () => { await db?.close(); });

  it('cria as salas e os presentes, com limite no nome, e apaga os presentes junto com a sala', async () => {
    const owner = (await db.query<{ id: string }>('insert into profiles default values returning id')).rows[0].id;
    const board = (await db.query<{ id: string }>("insert into boards(name, owner_id) values('Kanji', $1) returning id", [owner])).rows[0].id;
    await db.query('insert into board_members(board_id, user_id) values($1, $2)', [board, owner]);
    expect((await db.query('select banned, muted from boards where id=$1', [board])).rows[0]).toEqual({ banned: [], muted: [] });
    await expect(db.query("insert into boards(name, owner_id) values('', $1)", [owner])).rejects.toThrow();
    await expect(db.query('insert into boards(name, owner_id) values($1, $2)', ['x'.repeat(41), owner])).rejects.toThrow();
    await db.query('delete from boards where id=$1', [board]);
    expect((await db.query('select * from board_members')).rows).toHaveLength(0);
  });

  it('deixa as tabelas só para o servidor (RLS ligada, sem acesso para anon/authenticated)', async () => {
    const rls = await db.query<{ relname: string; relrowsecurity: boolean }>("select relname, relrowsecurity from pg_class where relname in ('boards','board_members') order by relname");
    expect(rls.rows).toEqual([{ relname: 'board_members', relrowsecurity: true }, { relname: 'boards', relrowsecurity: true }]);
    const grants = await db.query<{ grantee: string }>("select distinct grantee from information_schema.role_table_grants where table_name in ('boards','board_members') and grantee in ('anon','authenticated','PUBLIC')");
    expect(grants.rows).toEqual([]);
  });
});

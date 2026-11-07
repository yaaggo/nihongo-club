import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

describe('migration dos quadros salvos', () => {
  let db: PGlite;
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create table public.profiles (id uuid primary key default gen_random_uuid());
      create schema storage;
      create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);`);
    await db.exec(readFileSync('supabase/migrations/20261107030000_boards.sql', 'utf8'));
    await db.exec(readFileSync('supabase/migrations/20261108000000_saved_boards.sql', 'utf8'));
  }, 60000);
  afterAll(async () => { await db?.close(); });

  it('quadros antigos viram públicos e o banco barra o 5º quadro salvo da mesma pessoa', async () => {
    const owner = (await db.query<{ id: string }>('insert into profiles default values returning id')).rows[0].id;
    const other = (await db.query<{ id: string }>('insert into profiles default values returning id')).rows[0].id;
    const pub = (await db.query<{ kind: string; content_bytes: number }>("insert into boards(name, owner_id) values('Aberto', $1) returning kind, content_bytes", [owner])).rows[0];
    expect(pub).toEqual({ kind: 'public', content_bytes: 0 });
    for (let i = 0; i < 4; i++) await db.query("insert into boards(name, owner_id, kind) values($1, $2, 'saved')", [`S${i}`, owner]);
    await expect(db.query("insert into boards(name, owner_id, kind) values('S5', $1, 'saved')", [owner])).rejects.toThrow(/saved_board_limit/);
    await expect(db.query("update boards set kind = 'saved' where name = 'Aberto'")).rejects.toThrow(/saved_board_limit/);
    await db.query("insert into boards(name, owner_id, kind) values('Outra', $1, 'saved')", [other]);
    await expect(db.query("insert into boards(name, owner_id, kind) values('X', $1, 'outro')", [owner])).rejects.toThrow();
  });

  it('cria o bucket privado do conteúdo', async () => {
    const { rows } = await db.query("select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'board-content'");
    expect(rows).toEqual([{ public: false, file_size_limit: 4194304, allowed_mime_types: ['application/gzip'] }]);
  });
});

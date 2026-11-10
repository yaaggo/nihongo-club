// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { nextStat, statFromRow, type WordStat } from '../srs';

let db: PGlite;
const user = '00000000-0000-4000-8000-000000000f1a';
const other = '00000000-0000-4000-8000-000000000f1b';
const review = async (id: string, word: string, correct: boolean) => statFromRow((await db.query<{ r: Record<string, unknown> }>('select public.record_flashcard_review($1,$2,$3) r', [id, word, correct])).rows[0].r);
const hoursUntilDue = (stat: WordStat) => (Date.parse(stat.dueAt!) - Date.now()) / 3_600_000;

describe('flashcards no PostgreSQL (migração 20261107010000)', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    await db.exec(readFileSync('supabase/migrations/20261102120300_initial_schema.sql', 'utf8').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";', ''));
    await db.exec("create table public.words(id text primary key); insert into public.words(id) values ('w1'),('w2');");
    await db.exec(readFileSync('supabase/migrations/20261107010000_word_flashcards.sql', 'utf8'));
    await db.exec(readFileSync('supabase/migrations/20261110190352_flashcard_review_receipts.sql','utf8'));
    for (const [id, name] of [[user, 'flash_a'], [other, 'flash_b']]) {
      await db.query("insert into users(id,username,password_hash,internal_email) values($1,$2,'x',$3)", [id, name, `${name}@local.invalid`]);
      await db.query('insert into profiles(id,username,display_name) values($1,$2,$2)', [id, name]);
    }
  }, 60000);
  afterAll(async () => { await db?.close(); });

  it('a primeira resposta cria a linha; acertar sobe uma caixa (1 dia) e errar numa palavra nova fica na caixa 0 (10 min)', async () => {
    const right = await review(user, 'w1', true);
    expect(right).toMatchObject({ seen: 1, correct: 1, wrong: 0, streak: 1, box: 1, lastWrongAt: null });
    expect(hoursUntilDue(right)).toBeGreaterThan(23.9); expect(hoursUntilDue(right)).toBeLessThan(24.1);
    const wrong = await review(user, 'w2', false);
    expect(wrong).toMatchObject({ seen: 1, correct: 0, wrong: 1, streak: 0, box: 0 });
    expect(hoursUntilDue(wrong) * 60).toBeGreaterThan(9.9); expect(hoursUntilDue(wrong) * 60).toBeLessThan(10.1);
    expect(wrong.lastWrongAt).not.toBeNull();
  });
  it('reenvios concorrentes da mesma resposta só contam uma vez',async()=>{
    await db.exec("insert into words(id) values('dedupe-word')");
    const id='00000000-0000-4000-8000-000000000f22';
    const send=()=>db.query<{result:Record<string,unknown>}>("select record_flashcard_review_once($1,$2,'dedupe-word',true) result",[id,user]);
    const [a,b]=await Promise.all([send(),send()]);
    expect(a.rows[0].result).toEqual(b.rows[0].result);
    expect(a.rows[0].result.seen).toBe(1);
    await expect(db.query("select record_flashcard_review_once($1,$2,'dedupe-word',false)",[id,user])).rejects.toThrow();
  });
  it('as caixas seguem exatamente a mesma regra do código (nextStat): sobe uma, cai duas, teto 5', async () => {
    const sequence = [true, true, true, true, true, true, false, true, false, false];
    let mirror: WordStat | undefined;
    for (const correct of sequence) {
      const fromDb = await review(other, 'w1', correct);
      mirror = nextStat(mirror, correct, Date.now());
      expect({ seen: fromDb.seen, correct: fromDb.correct, wrong: fromDb.wrong, streak: fromDb.streak, box: fromDb.box }).toEqual({ seen: mirror.seen, correct: mirror.correct, wrong: mirror.wrong, streak: mirror.streak, box: mirror.box });
      expect(Math.abs(Date.parse(fromDb.dueAt!) - Date.parse(mirror.dueAt!))).toBeLessThan(5000);
    }
  });
  it('cada pessoa tem as suas estatísticas', async () => {
    const rows = (await db.query<{ user_id: string; seen: number }>('select user_id, seen from public.word_flashcard_stats where word_id = $1 order by seen', ['w1'])).rows;
    expect(rows.map((row) => row.user_id).sort()).toEqual([user, other].sort());
  });
  it('palavra inexistente é recusada pelo banco', async () => {
    await expect(review(user, 'nao-existe', true)).rejects.toThrow();
  });
  it('é privado: papéis públicos não leem a tabela nem chamam a função', async () => {
    await db.exec('set role anon');
    await expect(db.query('select * from public.word_flashcard_stats')).rejects.toThrow();
    await expect(db.query("select public.record_flashcard_review($1,'w1',true)", [user])).rejects.toThrow();
    await db.exec('reset role');
  });
  it('apagar a palavra ou a conta limpa as estatísticas', async () => {
    await db.exec("delete from public.words where id = 'w2'");
    expect((await db.query('select 1 from public.word_flashcard_stats where word_id = $1', ['w2'])).rows).toHaveLength(0);
    await db.query('delete from users where id = $1', [other]);
    expect((await db.query('select 1 from public.word_flashcard_stats where user_id = $1', [other])).rows).toHaveLength(0);
  });
});

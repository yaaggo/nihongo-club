// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
let db: PGlite;
const user = '00000000-0000-4000-8000-000000000321';
async function finish(at: string, errors = 0) {
  return (await db.query<{id:string}>(`insert into exercise_attempts(user_id,exercise_id,is_completed,status,correct_answers,incorrect_answers,completed_at) values($1,'streak-test',true,'completed',$2,$3,$4) returning id`,[user,10-errors,errors,at])).rows[0].id;
}
async function streak(today: string) { return (await db.query<{value:{current:number;longest:number;today:boolean}}>('select public.profile_streak($1,$2::date) value',[user,today])).rows[0].value; }
describe('Profile database migration', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    await db.exec(readFileSync('supabase/migrations/20261102120300_initial_schema.sql','utf8').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";',''));
    await db.exec('create table public.rp_review_attempts(user_id uuid,completed_at timestamptz,correct_answers integer,questions jsonb); create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);');
    await db.exec(readFileSync('supabase/migrations/20261104171426_public_profiles_streaks.sql','utf8'));
    await db.query("insert into users(id,username,password_hash,internal_email) values($1,'streak_tester','test','test@local.invalid')",[user]);
    await db.query("insert into profiles(id,username,display_name) values($1,'streak_tester','Tester')",[user]);
    await db.exec("insert into stages(id,slug,title,order_index) values('streak','streak','Streak',1); insert into modules(id,stage_id,slug,title,order_index) values('streak','streak','streak','Streak',1); insert into exercises(id,module_id,slug,title,exercise_type,question_count,order_index) values('streak-test','streak','streak','Streak','mixed',10,1);");
  },60000);
  afterAll(async () => { await db?.close(); });
  it('starts at zero and ignores unfinished exercises', async () => {
    await db.query("insert into exercise_attempts(user_id,exercise_id) values($1,'streak-test')",[user]);
    expect(await streak('2026-11-03')).toEqual({current:0,longest:0,today:false});
  });
  it('crosses Bahia midnight, counts once per day, and counts completed attempts with errors', async () => {
    await finish('2026-11-04T02:59:59Z');
    expect(await streak('2026-11-03')).toEqual({current:1,longest:1,today:true});
    const attempt = await finish('2026-11-04T03:00:00Z',2);
    await Promise.all([finish('2026-11-04T10:00:00Z'),finish('2026-11-04T18:00:00Z')]);
    await db.query('update exercise_attempts set correct_answers=9,incorrect_answers=1 where id=$1',[attempt]);
    expect(await streak('2026-11-04')).toEqual({current:2,longest:2,today:true});
    expect((await db.query('select * from profile_activity_days where user_id=$1',[user])).rows).toHaveLength(2);
  });
  it('allows the next day to be completed but resets after a skipped day', async () => {
    expect((await streak('2026-11-05')).current).toBe(2);
    expect((await streak('2026-11-06')).current).toBe(0);
    await finish('2026-11-06T12:00:00Z');
    expect(await streak('2026-11-06')).toEqual({current:1,longest:2,today:true});
  });
  it('persists the bio and does not grant public roles access to presence or activity logs', async () => {
    await db.query("update profiles set bio='Estudando japonês',banner_url='/test.webp' where id=$1",[user]);
    expect((await db.query('select bio from profiles where id=$1',[user])).rows[0]).toEqual({bio:'Estudando japonês'});
    await db.exec('set role anon');
    await expect(db.query('select * from profile_presence')).rejects.toThrow();
    await expect(db.query('select public.get_public_profile_stats($1)',[user])).rejects.toThrow();
    await db.exec('reset role');
    const result=(await db.query<{stats:{exercises:number;accuracy:number}}>('select get_public_profile_stats($1) stats',[user])).rows[0].stats;
    expect(result.exercises).toBe(5);
    expect(result.accuracy).toBe(98);
  });
});

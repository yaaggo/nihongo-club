// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll,beforeAll,describe,expect,it } from 'vitest';
let db:PGlite;
beforeAll(async()=>{
  db=new PGlite();
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;');
  await db.exec(readFileSync('supabase/migrations/20261102120300_initial_schema.sql','utf8').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";',''));
  await db.exec(readFileSync('supabase/migrations/20261102120500_module_step_progress.sql','utf8'));
  await db.exec(`create table module_journey_configs(module_id text primary key,steps jsonb);
    create table active_attempt_sessions(attempt_id uuid primary key,kind text,user_id uuid,payload jsonb,expires_at timestamptz);
    insert into stages(id,slug,title,order_index) values('test','test','Test',1);
    insert into modules(id,stage_id,slug,title,order_index) values('module','test','module','Module',1);
    insert into exercises(id,module_id,slug,title,exercise_type,question_count,order_index) values('exercise','module','exercise','Exercise','char_to_romaji',2,1);
    insert into module_journey_configs values('module','[{"key":"questions","exerciseId":"exercise"}]');`);
  await db.exec(readFileSync('supabase/migrations/20261110185721_exercise_completion_receipts.sql','utf8'));
},60000);
afterAll(async()=>{await db?.close();});
describe('atomic exercise completion on PostgreSQL',()=>{
  it('commits once, removes the session and returns the same receipt on concurrent retry',async()=>{
    const user=(await db.query<{id:string}>("insert into users(username,password_hash,internal_email) values('finisher','fixture','finish@test') returning id")).rows[0].id;
    await db.query("insert into profiles(id,username,display_name) values($1,'finisher','Finisher')",[user]);
    const id=(await db.query<{id:string}>("insert into exercise_attempts(user_id,exercise_id,started_at) values($1,'exercise',now()-interval '3 seconds') returning id",[user])).rows[0].id;
    await db.query("insert into active_attempt_sessions values($1,'exercise',$2,$3,now()+interval '2 hours')",[id,user,JSON.stringify({exerciseId:'exercise',questions:[{},{}]})]);
    const finish=(correct=2)=>db.query<{result:{attempt:{duration_ms:number;correct_answers:number}}}>("select finish_exercise_once($1,$2,'exercise',$3,$4,now(),'questions',$5) result",[id,user,correct,2-correct,JSON.stringify({success:true,passed:true})]);
    const [a,b]=await Promise.all([finish(),finish()]);
    expect(a.rows[0].result).toEqual(b.rows[0].result);
    expect(a.rows[0].result.attempt.correct_answers).toBe(2);
    expect(a.rows[0].result.attempt.duration_ms).toBeGreaterThanOrEqual(3000);
    expect((await finish(0)).rows[0].result).toEqual(a.rows[0].result);
    expect((await db.query('select * from active_attempt_sessions')).rows).toEqual([]);
    expect((await db.query('select step from module_step_progress')).rows).toEqual([{step:'questions'}]);
  });
});

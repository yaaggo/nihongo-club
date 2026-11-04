// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll,afterAll,describe,it,expect } from 'vitest';
import { STAGES,MODULES,EXERCISES } from '@/lib/content/data';
import { getJourneySteps } from '@/lib/journey/steps';

let db:PGlite,sequence=0;
const moduleId='hiragana-vogais';
const finalId='ex-hiragana-vowels-final';
const fullCount=EXERCISES.find((e)=>e.id===finalId)!.question_count;
const shortCount=Math.min(fullCount,Math.max(10,Math.ceil(fullCount/2)));
const questions=(n:number)=>Array.from({length:n},(_,i)=>({id:`q${i}`,format:'choice',accepted:['a'],correctAnswer:'a',options:['a','i'],prompt:'あ'}));
async function player() {
  const name=`review_${++sequence}`;
  const id=(await db.query<{id:string}>('insert into users(username,password_hash,internal_email) values($1,\'test\',$2) returning id',[name,name+'@test.invalid'])).rows[0].id;
  await db.query('insert into profiles(id,username,display_name) values($1,$2,$2)',[id,name]);return id;
}
async function complete(id:string) {
  for(const key of ['learn','writing','words']) await db.query('insert into module_step_progress(user_id,module_id,step) values($1,$2,$3)',[id,moduleId,key]);
  for(const step of getJourneySteps().filter((s)=>s.exerciseId)) {
    const e=EXERCISES.find((e)=>e.id===step.exerciseId)!;
    await db.query("insert into exercise_attempts(user_id,exercise_id,is_completed,status,correct_answers,incorrect_answers,completed_at) values($1,$2,true,'completed',$3,0,clock_timestamp())",[id,e.id,e.question_count]);
  }
}
async function due(id:string) {await db.query("update rp_module_reviews set last_passed_at=now()-interval '48 hours',due_at=now()-interval '1 second' where user_id=$1",[id]);await db.query('select refresh_due_reviews()');}
async function account(id:string) {return(await db.query<{fixed_earned:number;review_held:number;base_rp:number}>('select * from rp_accounts where user_id=$1',[id])).rows[0];}
async function review(id:string) {return(await db.query<{interval_hours:number;successes:number;full_required:boolean;cycle:number;held_rp:number}>('select * from rp_module_reviews where user_id=$1',[id])).rows[0];}
async function start(id:string,n=shortCount) {return(await db.query<{a:{id:string;mode:string}}>('select start_module_review($1,$2,$3) a',[id,moduleId,JSON.stringify(questions(n))])).rows[0].a;}
async function finish(id:string,attempt:string,correct:number) {return(await db.query<{a:{passed:boolean;restored_rp:number}}>('select finish_module_review($1,$2,$3) a',[id,attempt,correct])).rows[0].a;}

describe('module memory review transactions',()=>{
  beforeAll(async()=>{
    db=new PGlite();await db.exec('create role anon;create role authenticated;create role service_role bypassrls;');
    await db.exec(readFileSync('supabase/migrations/20261102120300_initial_schema.sql','utf8').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";',''));
    await db.exec(readFileSync('supabase/migrations/20261102120500_module_step_progress.sql','utf8'));
    await db.exec('create table module_journey_configs(module_id text primary key,steps jsonb not null);');
    for(const s of STAGES)await db.query('insert into stages(id,slug,title,order_index,is_available) values($1,$2,$3,$4,$5)',[s.id,s.slug,s.title,s.order_index,s.is_available]);
    for(const m of MODULES)await db.query('insert into modules(id,stage_id,slug,title,order_index,is_available) values($1,$2,$3,$4,$5,$6)',[m.id,m.stage_id,m.slug,m.title,m.order_index,m.is_available]);
    for(const e of EXERCISES)await db.query('insert into exercises(id,module_id,slug,title,exercise_type,question_count,order_index,is_available) values($1,$2,$3,$4,$5,$6,$7,$8)',[e.id,e.module_id,e.slug,e.title,e.exercise_type,e.question_count,e.order_index,e.is_available]);
    for(const id of ['hiragana-vogais','hiragana-linha-k'])await db.query('insert into module_journey_configs values($1,$2)',[id,JSON.stringify(getJourneySteps(id))]);
    await db.exec(readFileSync('supabase/migrations/20261104110106_competitive_ranking.sql','utf8'));
    await db.exec(readFileSync('supabase/migrations/20261104115007_module_review_retention.sql','utf8'));
  },60000);
  afterAll(async()=>{await db?.close();});
  it('starts the 24h schedule only after completing the entire module',async()=>{
    const id=await player();
    expect(await review(id)).toBeUndefined();
    await expect(start(id)).rejects.toThrow();
    await complete(id);
    expect(await account(id)).toMatchObject({fixed_earned:150,review_held:0,base_rp:150});
    expect(await review(id)).toMatchObject({interval_hours:24,successes:0,full_required:false});
    await expect(start(id)).rejects.toThrow(/unavailable/);
  });
  it('suspends only 35 RP when due, once, retaining completion and future module access evidence',async()=>{
    const id=await player();await complete(id);await due(id);
    await db.query('select refresh_due_reviews()');
    expect(await account(id)).toMatchObject({fixed_earned:150,review_held:35,base_rp:115});
    expect((await db.query('select * from rp_module_completions where user_id=$1',[id])).rows).toHaveLength(1);
    expect((await db.query('select * from exercise_attempts where user_id=$1 and exercise_id=$2 and is_completed',[id,finalId])).rows).toHaveLength(1);
  });
  it('accepts at least 80%, recovers 35 once, and schedules 36h then 48h',async()=>{
    const id=await player();await complete(id);await due(id);
    const a=await start(id);const duplicate=await start(id);expect(duplicate.id).toBe(a.id);
    const results=await Promise.all([finish(id,a.id,Math.ceil(shortCount*.8)),finish(id,a.id,Math.ceil(shortCount*.8))]);
    expect(results.every((r)=>r.passed)).toBe(true);
    expect(await account(id)).toMatchObject({fixed_earned:150,review_held:0,base_rp:150});
    expect(await review(id)).toMatchObject({interval_hours:36,successes:1,cycle:2});
    await due(id);const b=await start(id);await finish(id,b.id,shortCount);
    expect(await review(id)).toMatchObject({interval_hours:48,successes:2,cycle:3});
  });
  it('on short-test failure suspends 55 RP and requires the complete final with 100%',async()=>{
    const id=await player();await complete(id);await due(id);
    const a=await start(id);expect((await finish(id,a.id,Math.ceil(shortCount*.8)-1)).passed).toBe(false);
    expect(await account(id)).toMatchObject({fixed_earned:150,review_held:55,base_rp:95});
    expect(await review(id)).toMatchObject({full_required:true,interval_hours:24});
    await expect(start(id,shortCount)).rejects.toThrow(/Invalid review questions/);
    const b=await start(id,fullCount);expect(b.mode).toBe('full');
    expect((await finish(id,b.id,fullCount-1)).passed).toBe(false);
    expect((await account(id)).review_held).toBe(55);
    const c=await start(id,fullCount);expect(await finish(id,c.id,fullCount)).toMatchObject({passed:true,restored_rp:55});
    expect(await review(id)).toMatchObject({full_required:false,interval_hours:36,successes:1});
    expect((await account(id)).review_held).toBe(0);
  });
  it('also recovers suspended RP through a fresh successful original final attempt',async()=>{
    const id=await player();await complete(id);await due(id);
    const a=await start(id);await finish(id,a.id,0);
    await db.query("insert into exercise_attempts(user_id,exercise_id,is_completed,status,correct_answers,incorrect_answers,completed_at) values($1,$2,true,'completed',$3,0,clock_timestamp())",[id,finalId,fullCount]);
    expect((await account(id)).review_held).toBe(0);expect((await review(id)).interval_hours).toBe(36);
  });
  it('does not allow cross-user submission or expired sessions and rejects forged public calls',async()=>{
    const id=await player(),other=await player();await complete(id);await due(id);const a=await start(id);
    await expect(finish(other,a.id,shortCount)).rejects.toThrow(/not found/);
    await db.query("update rp_review_attempts set expires_at=now()-interval '1 second' where id=$1",[a.id]);
    await expect(finish(id,a.id,shortCount)).rejects.toThrow(/expired/);
    for(const role of ['anon','authenticated']) {
      await db.exec(`set role ${role}`);
      for(const sql of ['select * from rp_review_attempts','select refresh_due_reviews()',"select get_elo_state(gen_random_uuid())","select pass_module_review(gen_random_uuid(),'hiragana-vogais',1)"])
        await expect(db.query(sql)).rejects.toThrow(/permission denied/);
      await db.exec('reset role');
    }
  });
  it('keeps the audit ledger and account balances consistent after suspensions and recoveries',async()=>{
    expect((await db.query('select a.user_id from rp_accounts a where a.total_rp<>(select coalesce(sum(delta),0) from rp_events e where e.user_id=a.user_id)')).rows).toHaveLength(0);
    expect((await db.query("select user_id,source_key from rp_events where component='review' group by user_id,source_key having count(*)>1")).rows).toHaveLength(0);
  });
});

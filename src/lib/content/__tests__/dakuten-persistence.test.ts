// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { STAGES, MODULES, EXERCISES } from '../data';
import { DAKUTEN_CHARACTERS, DAKUTEN_WORDS } from '../dakuten';
import { getJourneySteps, normalizeJourneyTitles, type JourneyStep } from '@/lib/journey/steps';

const migration = readFileSync('supabase/migrations/20261105050205_hiragana_dakuten.sql', 'utf8');
const moduleId = 'hiragana-dakuten';
let db: PGlite;
let userId: string;
describe('Dakuten publication on PostgreSQL', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    await db.exec(readFileSync('supabase/migrations/20261102120300_initial_schema.sql', 'utf8').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";', ''));
    await db.exec(readFileSync('supabase/migrations/20261102120500_module_step_progress.sql', 'utf8'));
    await db.exec(`alter table characters add column stroke_count integer;
      alter table stage_challenges add column time_limit_ms integer;
      create table words(id text primary key,module_id text references modules(id),kana text,romaji text,meaning text,aliases text[],kanji text,example jsonb);
      create table module_journey_configs(module_id text primary key,steps jsonb not null,bonus_coords jsonb);`);
    for (const s of STAGES) await db.query('insert into stages(id,slug,title,order_index,is_available) values($1,$2,$3,$4,$5)', [s.id,s.slug,s.title,s.order_index,s.is_available]);
    for (const m of MODULES) await db.query('insert into modules(id,stage_id,slug,title,order_index,is_available) values($1,$2,$3,$4,$5,$6)', [m.id,m.stage_id,m.slug,m.title,m.order_index,m.id === moduleId ? false : m.is_available]);
    for (const e of EXERCISES.filter((e) => e.module_id !== moduleId)) await db.query('insert into exercises(id,module_id,slug,title,exercise_type,question_count,order_index,is_available) values($1,$2,$3,$4,$5,$6,$7,$8)', [e.id,e.module_id,e.slug,e.title,e.exercise_type,e.question_count,e.order_index,e.is_available]);
    for (const id of ['hiragana-vogais','hiragana-linha-k']) await db.query('insert into module_journey_configs(module_id,steps) values($1,$2)', [id,JSON.stringify(getJourneySteps(id))]);
    await db.exec(readFileSync('supabase/migrations/20261104110106_competitive_ranking.sql', 'utf8'));
    await db.exec(readFileSync('supabase/migrations/20261104115007_module_review_retention.sql', 'utf8'));
    userId = (await db.query<{id:string}>("insert into users(username,password_hash,internal_email) values('s_persistence','hash','s@nihongo.local') returning id")).rows[0].id;
    await db.query("insert into profiles(id,username,display_name) values($1,'s_persistence','Aluno S')", [userId]);
    await db.query("insert into module_step_progress(user_id,module_id,step) values($1,'hiragana-vogais','learn')", [userId]);
    await db.exec(migration);
  }, 60000);
  afterAll(async () => { await db?.close(); });

  it('publishes the same curriculum and journey as the local fallback and preserves old points', async () => {
    expect((await db.query('select is_available from modules where id=$1',[moduleId])).rows[0]).toEqual({is_available:true});
    expect((await db.query('select * from characters where module_id=$1 order by order_index',[moduleId])).rows).toEqual(DAKUTEN_CHARACTERS);
    expect((await db.query('select id,kana,romaji,meaning,aliases from words where module_id=$1 order by id',[moduleId])).rows).toEqual([...DAKUTEN_WORDS].sort((a,b) => a.id.localeCompare(b.id)).map(({id,kana,romaji,meaning,aliases})=>({id,kana,romaji,meaning,aliases})));
    expect((await db.query('select * from words where module_id=$1 and example is not null',[moduleId])).rows).toHaveLength(DAKUTEN_WORDS.length);
    expect(normalizeJourneyTitles((await db.query<{steps:unknown}>('select steps from module_journey_configs where module_id=$1',[moduleId])).rows[0].steps as JourneyStep[])).toEqual(getJourneySteps(moduleId));
    expect((await db.query('select fixed_earned from rp_accounts where user_id=$1',[userId])).rows[0]).toEqual({fixed_earned:5});
    expect((await db.query('select * from rp_record_boards where module_id=$1 or exercise_id in(select id from exercises where module_id=$1)',[moduleId])).rows).toHaveLength(5);
    expect((await db.query('select * from rp_record_boards where enabled')).rows).toHaveLength(0);
  });
  it('awards 150 RP exactly once and keeps progress on repeated publication', async () => {
    for (const s of getJourneySteps(moduleId)) {
      if (!s.exerciseId) await db.query('insert into module_step_progress(user_id,module_id,step) values($1,$2,$3)',[userId,moduleId,s.key]);
      else {
        const count = EXERCISES.find((e) => e.id === s.exerciseId)!.question_count;
        await db.query(`insert into exercise_attempts(user_id,exercise_id,is_completed,status,correct_answers,incorrect_answers,duration_ms,completed_at)
          values($1,$2,true,'completed',$3,0,10000,clock_timestamp())`,[userId,s.exerciseId,count]);
      }
    }
    await db.exec(migration);
    expect((await db.query('select fixed_earned from rp_accounts where user_id=$1',[userId])).rows[0]).toEqual({fixed_earned:155});
    expect((await db.query('select * from rp_module_completions where user_id=$1 and module_id=$2',[userId,moduleId])).rows).toHaveLength(1);
    expect((await db.query('select interval_hours from rp_module_reviews where user_id=$1 and module_id=$2',[userId,moduleId])).rows).toEqual([{interval_hours:24}]);
    expect((await db.query('select * from exercise_attempts where user_id=$1',[userId])).rows).toHaveLength(4);
  });
  it('stores family progress without creating extra RP awards', async () => {
    const id = (await db.query<{id:string}>("insert into users(username,password_hash,internal_email) values('daku_family_test','hash','daku-family@nihongo.local') returning id")).rows[0].id;
    await db.query("insert into profiles(id,username,display_name) values($1,'daku_family_test','Aluno')", [id]);
    for (const key of ['daku_learn_g','daku_learn_z','daku_learn_d','daku_learn_b','daku_learn_p']) {
      await db.query('insert into module_step_progress(user_id,module_id,step) values($1,$2,$3)', [id,moduleId,key]);
    }
    const before = await db.query<{fixed_earned:number}>('select fixed_earned from rp_accounts where user_id=$1', [id]);
    expect(before.rows[0]?.fixed_earned ?? 0).toBe(0);
    await db.query("insert into module_step_progress(user_id,module_id,step) values($1,$2,'learn')", [id,moduleId]);
    expect((await db.query('select fixed_earned from rp_accounts where user_id=$1',[id])).rows[0]).toEqual({fixed_earned:5});
    expect((await db.query("select * from rp_events where user_id=$1 and source_key='activity:hiragana-dakuten:learn'",[id])).rows).toHaveLength(1);
  });
});

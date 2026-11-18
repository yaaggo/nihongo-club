// @vitest-environment node
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync} from 'node:fs';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
let db:PGlite;
beforeAll(async()=>{
  db=new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
    create schema auth;create function auth.jwt() returns jsonb language sql as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
    create function auth.uid() returns uuid language sql as $$select (auth.jwt()->>'sub')::uuid$$;
    create schema realtime;create table realtime.messages(extension text,topic text);
    create function realtime.topic() returns text language sql as $$select current_setting('realtime.topic',true)$$;
    grant usage on schema realtime to authenticated;grant select,insert on realtime.messages to authenticated;alter table realtime.messages enable row level security;
    create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
  for(const file of readdirSync('supabase/migrations').filter(file=>file.endsWith('.sql')).sort()){
    const sql=readFileSync(`supabase/migrations/${file}`,'utf8').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";','');
    try{await db.exec(sql);}catch(error){throw new Error(`Migration failed: ${file}`,{cause:error});}
  }
},120000);
afterAll(async()=>{await db?.close();});
describe('complete database installation',()=>{
  it('stores KanaType results per variant and retains the same record comparison on retries', async () => {
    const hash = 'a'.repeat(32) + ':' + 'b'.repeat(128);
    const { rows: [{ id: user }] } = await db.query<{ id: string }>(
      "select (register_account('kana_type_owner',$1,'KanaType Owner')->>'id')::uuid id", [hash],
    );
    const result = (speed: number, script = 'romaji') => ({ summary: { speed, config: { script, mode: 'time', goal: 10 } } });
    const save = (id: string, speed: number, script?: string) =>
      db.query<{ created_at: Date; previous_best: string | null }>(
        'select * from save_kana_type_result($1,$2,$3)', [user, id, JSON.stringify(result(speed, script))],
      );
    const access = await db.query<{ anon_reader: boolean; authenticated_writer: boolean }>(`
      select has_table_privilege('anon','public.kana_type_results','select') as anon_reader,
        has_function_privilege('authenticated','public.save_kana_type_result(uuid,uuid,jsonb)','execute') as authenticated_writer
    `);
    expect(access.rows[0]).toEqual({ anon_reader: false, authenticated_writer: false });
    await db.exec('set role service_role');
    try {
      const id = randomUUID();
      const first = (await save(id, 32.7)).rows[0];
      expect(first.previous_best).toBeNull();
      expect(Number((await save(randomUUID(), 40.1)).rows[0].previous_best)).toBe(32.7);
      expect((await save(randomUUID(), 170.4, 'hiragana')).rows[0].previous_best).toBeNull();
      expect((await save(id, 32.7)).rows[0]).toEqual(first);
      await expect(save(id, 50)).rejects.toThrow('kana_type_result_conflict');
    } finally {
      await db.exec('reset role');
    }
  });

  it('commits competitive answers in order and recovers feedback without allowing a second choice',async()=>{
    const hash='a'.repeat(32)+':'+ 'b'.repeat(128);
    const user=(await db.query<{id:string}>("select (register_account('answer_owner',$1,'Answer Owner')->>'id')::uuid id",[hash])).rows[0].id;
    const exercise=(await db.query<{id:string}>('select id from exercises order by id limit 1')).rows[0].id;
    const attempt=(await db.query<{id:string}>("insert into exercise_attempts(user_id,exercise_id,started_at) values($1,$2,now()-interval '10 seconds') returning id",[user,exercise])).rows[0].id;
    const payload={exerciseId:exercise,competitive:true,questions:[{id:'one',correctAnswer:'a'},{id:'two',correctAnswer:'i'}]};
    await db.query("insert into active_attempt_sessions(attempt_id,kind,user_id,payload,expires_at) values($1,'exercise',$2,$3,now()+interval '1 hour')",[attempt,user,JSON.stringify(payload)]);
    const answer=(question:string,value:string,correct=true)=>db.query<{feedback:{isCorrect:boolean;correctAnswer:string}}>('select commit_exercise_answer($1,$2,$3,$4,$5) feedback',[attempt,user,question,value,correct]);
    await expect(answer('two','i')).rejects.toThrow('invalid_question');
    expect((await answer('one','a')).rows[0].feedback).toEqual({isCorrect:true,correctAnswer:'a'});
    expect((await answer('one','a',false)).rows[0].feedback.isCorrect).toBe(true);
    await expect(answer('one','i')).rejects.toThrow('already_answered');
    await Promise.all([answer('two','i'),answer('two','i')]);
    expect((await db.query<{count:number}>("select jsonb_array_length(payload->'submittedAnswers') count from active_attempt_sessions where attempt_id=$1",[attempt])).rows[0].count).toBe(2);
    const { rows: [timing] } = await db.query<{duration_ms:number; submitted_at:Date}>(`
      select floor(extract(epoch from ((s.payload->>'lastAnswerAt')::timestamptz - a.started_at)) * 1000)::bigint as duration_ms,
        (s.payload->>'lastAnswerAt')::timestamptz + interval '3 seconds' as submitted_at
      from exercise_attempts a join active_attempt_sessions s on s.attempt_id = a.id where a.id = $1
    `, [attempt]);
    const completed=await db.query<{result:{attempt:{duration_ms:number}}}>(
      "select finish_exercise_once($1,$2,$3,2,0,$4,null,'{}'::jsonb) result",
      [attempt,user,exercise,timing.submitted_at],
    );
    expect(timing.duration_ms).toBeGreaterThanOrEqual(10000);
    expect(completed.rows[0].result.attempt.duration_ms).toBe(timing.duration_ms);
  });
  it('aggregates more than one API page of duel history without exposing it publicly',async()=>{
    const hash='a'.repeat(32)+':'+ 'b'.repeat(128);
    const account=async(name:string)=>(await db.query<{id:string}>('select (register_account($1,$2,$1)->>\'id\')::uuid id',[name,hash])).rows[0].id;
    const winner=await account('aggregate_winner'),loser=await account('aggregate_loser');
    await db.query("insert into duel_results(id,winner_id,participant_ids,finished_at,summary) select gen_random_uuid(),$1,array[$1,$2]::uuid[],now(),'{}'::jsonb from generate_series(1,1001)",[winner,loser]);
    const totals=(await db.query<{user_id:string;wins:number;losses:number}>('select * from get_duel_record_totals()')).rows;
    expect(totals.find(row=>row.user_id===winner)).toMatchObject({wins:1001,losses:0});
    expect(totals.find(row=>row.user_id===loser)).toMatchObject({wins:0,losses:1001});
    await db.exec('set role anon');await expect(db.query('select * from get_duel_record_totals()')).rejects.toThrow();await db.exec('reset role');
  });
  it('creates the course and protects private records while keeping teaching content readable',async()=>{
    expect((await db.query<{count:number}>("select count(*)::integer count from modules where is_available")).rows[0].count).toBe(29);
    await db.exec('set role anon');
    await expect(db.query('select * from users')).rejects.toThrow();
    await expect(db.query('select * from profiles')).rejects.toThrow();
    await expect(db.query('select * from exercise_attempts')).rejects.toThrow();
    expect((await db.query('select id from stages')).rows.length).toBeGreaterThan(0);
    await db.exec('reset role');
  });
  it('runs bounded maintenance without deleting course content or the admin account',async()=>{
    const before=(await db.query<{count:number}>('select count(*)::integer count from modules')).rows[0].count;
    await db.query('select run_app_maintenance(1000)');
    expect((await db.query<{count:number}>('select count(*)::integer count from modules')).rows[0].count).toBe(before);
    expect((await db.query("select password_hash from users where username='admin'")).rows).toEqual([{password_hash:'!password-setup-required'}]);
  });

  it('aggregates private dashboard activity and keeps attempts after maintenance', async () => {
    const hash = 'a'.repeat(32) + ':' + 'b'.repeat(128);
    const { rows: [{ id: user }] } = await db.query<{ id: string }>(
      "select (register_account('dashboard_owner',$1,'Dashboard Owner')->>'id')::uuid id", [hash],
    );
    const { rows: [{ id: other }] } = await db.query<{ id: string }>(
      "select (register_account('dashboard_peer',$1,'Dashboard Peer')->>'id')::uuid id", [hash],
    );
    const { rows: [{ id: exercise }] } = await db.query<{ id: string }>('select id from exercises limit 1');
    const { rows: [{ id: word }] } = await db.query<{ id: string }>('select id from words limit 1');
    await db.query(`
      insert into exercise_attempts(user_id,exercise_id,started_at,completed_at,correct_answers,is_completed,status)
      values($1,$2,now(),now(),1,true,'completed'),($1,$2,now()-interval '2 days',null,0,false,'in_progress'),
        ($3,$2,now(),now(),1,true,'completed')
    `, [user, exercise, other]);
    await db.query(`
      insert into duel_results(id,winner_id,participant_ids,finished_at,summary)
      values(gen_random_uuid(),$1,array[$1,$2]::uuid[],now(),'{"phase":"finished"}'),
        (gen_random_uuid(),$2,array[$1,$2]::uuid[],now(),'{"phase":"finished"}'),
        (gen_random_uuid(),null,array[$1,$2]::uuid[],now(),'{"phase":"finished"}'),
        (gen_random_uuid(),null,array[$1,$2]::uuid[],now(),'{"phase":"cancelled"}')
    `, [user, other]);
    const practices = [user, other].map(winner => ({
      id: randomUUID(), phase: 'finished', winner, practice: true,
      players: [{ id: user }, { id: other }], finishedAt: Date.now(),
    }));
    await db.exec('set role service_role');
    try {
      const { rows } = await db.query(`
        select commit_duel_state((read_duel_state()->>'version')::bigint, $1) as committed
      `, [JSON.stringify({ queue: [], matches: practices })]);
      expect(rows).toEqual([{ committed: true }]);
      const archived = await db.query('select winner_id, is_practice from duel_results where id = any($1::uuid[])', [practices.map(match => match.id)]);
      expect(archived.rows).toEqual(expect.arrayContaining([user, other].map(winner_id => ({ winner_id, is_practice: true }))));
      const ranking = await db.query('select wins, losses from get_duel_record_totals() where user_id = $1', [user]);
      expect(ranking.rows).toEqual([{ wins: 1, losses: 1 }]);
    } finally {
      await db.exec('reset role');
    }
    const round = randomUUID(), review = randomUUID();
    const record = (id: string, roundId: string) => db.query(
      'select record_flashcard_review_once($1,$2,$3,true,$4)', [id, user, word, roundId],
    );
    await record(review, round);
    await record(review, round);
    await expect(record(review, randomUUID())).rejects.toThrow('review_conflict');
    await record(randomUUID(), round);
    await record(randomUUID(), randomUUID());
    const attemptTotals = async () => (await db.query(
      'select total_attempts, completed_attempts from get_admin_exercise_attempt_totals() where user_id = $1', [user],
    )).rows[0];
    expect(await attemptTotals()).toEqual({ total_attempts: 2, completed_attempts: 1 });
    await db.query('select run_app_maintenance(1000)');
    expect((await db.query('select id from exercise_attempts where user_id = $1 and not is_completed', [user])).rows).toHaveLength(0);
    expect(await attemptTotals()).toEqual({ total_attempts: 2, completed_attempts: 1 });
    for (const role of ['anon', 'authenticated', 'service_role']) {
      const { rows } = await db.query(
        "select has_function_privilege($1, 'public.get_admin_exercise_attempt_totals()', 'EXECUTE') allowed", [role],
      );
      expect(rows[0]).toEqual({ allowed: role === 'service_role' });
    }
    await db.exec('set role service_role');
    try {
      expect(await attemptTotals()).toEqual({ total_attempts: 2, completed_attempts: 1 });
    } finally {
      await db.exec('reset role');
    }
    const { rows: [{ activity }] } = await db.query<{
      activity: { today: string; activeDays: string[]; points: Record<string, unknown>[] };
    }>('select get_dashboard_activity($1) activity', [user]);
    expect(activity.points).toHaveLength(30);
    expect(activity.activeDays).toContain(activity.today);
    expect(activity.points.at(-1)).toMatchObject({
      day: activity.today, exercisesAttempted: 1, exercisesFinished: 1,
      duelsPlayed: 5, duelsWon: 1, duelsLost: 1, flashcardsAnswered: 3, flashcardsUnique: 1, flashcardRounds: 2,
    });
    expect(activity.points.at(-3)).toMatchObject({ exercisesAttempted: 1, exercisesFinished: 0 });
    expect((await db.query("select has_function_privilege('anon','public.get_dashboard_activity(uuid)','EXECUTE') allowed")).rows[0]).toEqual({ allowed: false });
    await db.query('delete from duel_results where participant_ids @> array[$1]::uuid[]', [user]);
  });
  it('limits a private board token to its sender and invalidates its room epoch after moderation',async()=>{
    const hash='a'.repeat(32)+':'+ 'b'.repeat(128);
    const account=async(name:string)=>(await db.query<{id:string}>('select (register_account($1,$2,$1)->>\'id\')::uuid id',[name,hash])).rows[0].id;
    const owner=await account('private_owner'),peer=await account('private_peer');
    const board=(await db.query<{id:string}>("insert into boards(name,owner_id,kind) values('Private',$1,'saved') returning id",[owner])).rows[0].id;
    for(const id of[owner,peer])await db.query('select join_board_room($1,$2)',[board,id]);
    const sid=randomUUID();await db.query("select open_auth_session($1,$2,$3,now()+interval '1 hour')",[sid,owner,hash]);
    await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:owner,session_id:sid,board_id:board,board_epoch:0})]);
    await db.exec('set role authenticated');
    expect((await db.query<{allowed:boolean}>('select app_private.board_channel_access($1,true) allowed',[`board:${board}:0:${owner}`])).rows[0].allowed).toBe(true);
    expect((await db.query<{allowed:boolean}>('select app_private.board_channel_access($1,true) allowed',[`board:${board}:0:${peer}`])).rows[0].allowed).toBe(false);
    await db.exec('reset role');
    await db.query("select moderate_board_room($1,$2,'kick',$3)",[board,owner,peer]);
    expect((await db.query<{allowed:boolean}>('select app_private.board_channel_access($1,false) allowed',[`board:${board}:0:${owner}`])).rows[0].allowed).toBe(false);
  });
  it('restores an isolated database snapshot with course, results and security intact',async()=>{
    const backup=await db.dumpDataDir();
    const restored=new PGlite({loadDataDir:backup});
    try{
      expect((await restored.query<{count:number}>('select count(*)::integer count from modules where is_available')).rows[0].count).toBe(29);
      expect((await restored.query<{count:number}>('select count(*)::integer count from duel_results')).rows[0].count).toBe(1001);
      expect((await restored.query("select password_hash from users where username='admin'")).rows).toEqual([{password_hash:'!password-setup-required'}]);
      await restored.exec('set role anon');await expect(restored.query('select * from auth_sessions')).rejects.toThrow();
    }finally{await restored.close();}
  },60000);
});

// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { STAGES, MODULES, EXERCISES } from '../data';
import { DAKUTEN_FAMILY_CHARACTERS } from '../dakuten-family';
import { DAKUTEN_FAMILY_ALL_WORDS } from '../dakuten-family-words';
import { DAKUTEN_GROUPS, dakutenFamilyModuleId } from '@/lib/journey/dakuten';
import { getJourneySteps, normalizeJourneyTitles, type JourneyStep } from '@/lib/journey/steps';
import { DAKUTEN_FAMILY_BUDGET } from '@/lib/ranking/config';

const migration = readFileSync('supabase/migrations/20261105190000_dakuten_family_submodules.sql', 'utf8');
const ids = DAKUTEN_GROUPS.map(group => dakutenFamilyModuleId(group.id));
const read = (name: string) => readFileSync(`supabase/migrations/${name}`, 'utf8');
let db: PGlite;
let userId: string;

describe('Submódulos de Dakuten em PostgreSQL', () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    await db.exec(read('20261102120300_initial_schema.sql').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";', ''));
    await db.exec(read('20261102120500_module_step_progress.sql'));
    await db.exec(`alter table characters add column stroke_count integer;
      alter table stage_challenges add column time_limit_ms integer;
      create table words(id text primary key,module_id text references modules(id),kana text,romaji text,meaning text,aliases text[],kanji text,example jsonb);
      create table module_journey_configs(module_id text primary key,steps jsonb not null,bonus_coords jsonb);`);
    for (const s of STAGES) await db.query('insert into stages(id,slug,title,order_index,is_available) values($1,$2,$3,$4,$5)', [s.id,s.slug,s.title,s.order_index,s.is_available]);
    // Estado do banco antes desta migração: Dakuten era um módulo único (11) e Combinações vinha logo depois (12).
    const legacy: Record<string, [number, boolean]> = { 'hiragana-dakuten': [11, true], 'hiragana-combinacoes': [12, true] };
    for (const m of MODULES.filter(m => !ids.includes(m.id))) {
      const [order, available] = legacy[m.id] ?? [m.order_index, m.is_available];
      await db.query('insert into modules(id,stage_id,slug,title,order_index,is_available) values($1,$2,$3,$4,$5,$6)', [m.id,m.stage_id,m.slug,m.title,order,available]);
    }
    for (const e of EXERCISES.filter(e => e.module_id === 'hiragana-vogais' || e.module_id === 'hiragana-linha-k')) await db.query('insert into exercises(id,module_id,slug,title,exercise_type,question_count,order_index,is_available) values($1,$2,$3,$4,$5,$6,$7,$8)', [e.id,e.module_id,e.slug,e.title,e.exercise_type,e.question_count,e.order_index,e.is_available]);
    await db.query("insert into exercises(id,module_id,slug,title,exercise_type,question_count,order_index,is_available) values('ex-hiragana-daku-final','hiragana-dakuten','desafio','Final','mixed',56,4,true)");
    for (const id of ['hiragana-vogais','hiragana-linha-k']) await db.query('insert into module_journey_configs(module_id,steps) values($1,$2)', [id,JSON.stringify(getJourneySteps(id))]);
    await db.query("insert into stage_challenges(id,stage_id,slug,title,description,max_errors,time_limit_ms,is_available) values('challenge-dakuten-tempo','hiragana','tempo','Tempo','x',1,60000,true)");
    await db.exec(read('20261104110106_competitive_ranking.sql'));
    await db.exec(read('20261104115007_module_review_retention.sql'));
    userId = (await db.query<{id:string}>("insert into users(username,password_hash,internal_email) values('s_family','hash','s-family@nihongo.local') returning id")).rows[0].id;
    await db.query("insert into profiles(id,username,display_name) values($1,'s_family','Aluno F')", [userId]);
    await db.exec(migration);
  }, 60000);
  afterAll(async () => { await db?.close(); });

  it('publica os submódulos, oculta o módulo antigo e move Combinações para depois', async () => {
    const rows = (await db.query<{ id: string; order_index: number; is_available: boolean }>('select id,order_index,is_available from modules where id like $1 order by order_index', ['hiragana-dakuten-%'])).rows;
    expect(rows.map(r => [r.id, r.order_index, r.is_available])).toEqual(ids.map((id, i) => [id, 11 + i, true]));
    expect((await db.query("select order_index,is_available from modules where id='hiragana-dakuten'")).rows[0]).toEqual({ order_index: 99, is_available: false });
    expect((await db.query("select order_index from modules where id='hiragana-combinacoes'")).rows[0]).toEqual({ order_index: 16 });
    expect((await db.query("select is_available from stage_challenges where id='challenge-dakuten-tempo'")).rows[0]).toEqual({ is_available: false });
    expect((await db.query("select planned_modules from rp_tracks where id='hiragana'")).rows[0]).toEqual({ planned_modules: 16 });
  });

  it('persiste o mesmo conteúdo e as mesmas jornadas do fallback local', async () => {
    expect((await db.query('select count(*)::int n from characters where module_id like $1', ['hiragana-dakuten-%'])).rows[0]).toEqual({ n: DAKUTEN_FAMILY_CHARACTERS.length });
    expect((await db.query('select count(*)::int n from words where module_id like $1', ['hiragana-dakuten-%'])).rows[0]).toEqual({ n: DAKUTEN_FAMILY_ALL_WORDS.length });
    expect((await db.query('select count(*)::int n from words where module_id like $1 and example is not null', ['hiragana-dakuten-%'])).rows[0]).toEqual({ n: 35 });
    for (const id of ids) expect(normalizeJourneyTitles((await db.query<{ steps: unknown }>('select steps from module_journey_configs where module_id=$1', [id])).rows[0].steps as JourneyStep[])).toEqual(getJourneySteps(id));
  });

  it('distribui 300 RP: 60 por submódulo, com orçamento validado pelo servidor', async () => {
    const budgets = (await db.query<{ module_id: string; total: number }>(
      `select r.module_id, (coalesce(sum(a.amount),0)+r.completion_rp)::int total from rp_modules r left join rp_activities a on a.module_id=r.module_id
       where r.module_id like 'hiragana-dakuten-%' group by r.module_id,r.completion_rp order by r.module_id`)).rows;
    expect(budgets).toHaveLength(5);
    expect(budgets.every(row => row.total === DAKUTEN_FAMILY_BUDGET)).toBe(true);
    expect(budgets.reduce((sum, row) => sum + row.total, 0)).toBe(300);
  });

  it('concede exatamente 60 RP ao concluir um submódulo e não repete ao reaplicar a migração', async () => {
    const id = ids[0];
    for (const step of getJourneySteps(id)) {
      if (!step.exerciseId) { await db.query('insert into module_step_progress(user_id,module_id,step) values($1,$2,$3)', [userId, id, step.key]); continue; }
      const count = EXERCISES.find(e => e.id === step.exerciseId)!.question_count;
      await db.query(`insert into exercise_attempts(user_id,exercise_id,is_completed,status,correct_answers,incorrect_answers,duration_ms,completed_at)
        values($1,$2,true,'completed',$3,0,10000,clock_timestamp())`, [userId, step.exerciseId, count]);
    }
    expect((await db.query('select fixed_earned from rp_accounts where user_id=$1', [userId])).rows[0]).toEqual({ fixed_earned: 60 });
    expect((await db.query('select * from rp_module_completions where user_id=$1 and module_id=$2', [userId, id])).rows).toHaveLength(1);
    await db.exec(migration);
    expect((await db.query('select fixed_earned from rp_accounts where user_id=$1', [userId])).rows[0]).toEqual({ fixed_earned: 60 });
    expect((await db.query('select * from rp_record_boards where enabled')).rows).toHaveLength(0);
  });
});

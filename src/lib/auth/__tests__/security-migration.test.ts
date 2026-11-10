// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../session';

let db: PGlite;
const password = hashPassword('migration-password');
async function register(name: string) {
  return (await db.query<{ profile: { id: string; username: string } }>('select register_account($1,$2,$3) as profile', [name,password,name])).rows[0].profile;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
  await db.exec(readFileSync('supabase/migrations/20261102120300_initial_schema.sql','utf8').replace('CREATE EXTENSION IF NOT EXISTS "pgcrypto";', ''));
  const unsafe=readFileSync('supabase/migrations/20261102192000_seed_admin_user.sql','utf8').match(/'admin', '([^']+)'/)![1];
  await db.query("insert into users(username,password_hash,internal_email) values('admin',$1,'admin@local')",[unsafe]);
  await db.exec("insert into profiles(id,username,display_name) select id,username,'Admin' from users where username='admin'");
  await db.exec(readFileSync('supabase/migrations/20261110184812_auth_security_foundation.sql','utf8'));
}, 60000);
afterAll(async () => { await db?.close(); });

describe('authentication transactions on PostgreSQL', () => {
  it('disables the known production seed password without deleting the account',async()=>{
    expect((await db.query("select password_hash from users where username='admin'")).rows).toEqual([{password_hash:'!password-setup-required'}]);
  });
  it('uses a literal case-insensitive identity and atomically creates account and profile', async () => {
    const a = await register('audit_user'), b = await register('auditxuser');
    expect(a.id).not.toBe(b.id);
    await expect(register('AUDIT_USER')).rejects.toThrow();
    await expect(register('admin')).rejects.toThrow();
    const { rows } = await db.query('select id from users where username_normalized=$1', ['audit_user']);
    expect(rows).toEqual([{ id: a.id }]);
    expect((await db.query('select u.id from users u left join profiles p on p.id=u.id where p.id is null')).rows).toEqual([]);
  });
  it('password change revokes sessions and an old verified password cannot open another one', async () => {
    const user = await register('session_owner'), id = randomUUID();
    const open = (hash: string) => db.query<{ ok: boolean }>("select open_auth_session($1,$2,$3,now()+interval '1 day') ok", [id,user.id,hash]);
    expect((await open(password)).rows[0].ok).toBe(true);
    const next = hashPassword('migration-new-password');
    expect((await db.query<{ ok: boolean }>('select change_account_password($1,$2,$3) ok', [user.id,next,password])).rows[0].ok).toBe(true);
    expect((await db.query('select id from auth_sessions where user_id=$1', [user.id])).rows).toEqual([]);
    expect((await open(password)).rows[0].ok).toBe(false);
    expect((await open(next)).rows[0].ok).toBe(true);
  });
  it('shares an atomic limit across concurrent callers', async () => {
    const results = await Promise.all(Array.from({ length: 9 }, () => db.query<{ result: { allowed: boolean } }>('select take_auth_rate_limit($1,5,600) result', ['a'.repeat(64)])));
    expect(results.filter(result => result.rows[0].result.allowed)).toHaveLength(5);
  });
  it('does not expose session data or privileged RPCs to public clients', async () => {
    expect((await db.query("select has_table_privilege('anon','auth_sessions','select') allowed")).rows).toEqual([{allowed:false}]);
    expect((await db.query("select has_function_privilege('anon','change_account_password(uuid,text,text)','execute') allowed")).rows).toEqual([{allowed:false}]);
  });
});

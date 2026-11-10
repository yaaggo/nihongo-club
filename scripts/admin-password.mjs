import { existsSync } from 'node:fs';
import { Writable } from 'node:stream';
import { createInterface } from 'node:readline/promises';
import { randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { createClient } from '@supabase/supabase-js';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const username = process.argv[2] ?? 'admin';
if (!['admin','adm'].includes(username) || process.argv.length > 3) throw new Error('Use npm run admin:password -- admin. A senha só pode ser informada no prompt oculto.');
if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Execute em um terminal interativo para digitar a senha sem exibi-la.');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Configure NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente ou em .env.local.');

const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const { data: account, error: lookupError } = await db.from('users').select('id').eq('username_normalized',username).maybeSingle();
if (lookupError || !account) throw new Error('Conta administrativa não encontrada. Aplique a migração auth_security_foundation antes de executar.');
const silentOutput = new Writable({ write(_chunk,_encoding,callback) { callback(); } });
const prompt = createInterface({input:process.stdin,output:silentOutput,terminal:true});
try {
  process.stdout.write(`Nova senha de ${username} (12–256 caracteres, entrada oculta): `);
  const password = await prompt.question('');
  process.stdout.write('\nConfirme a senha (entrada oculta): ');
  const confirmation = await prompt.question('');
  process.stdout.write('\n');
  if (password.length < 12 || password.length > 256 || password !== confirmation) throw new Error('Senha fora do limite ou confirmação diferente. Nenhuma alteração foi feita.');
  const salt = randomBytes(16).toString('hex');
  const derived = await promisify(scrypt)(password,salt,64);
  const hash = `${salt}:${derived.toString('hex')}`;
  const { data, error } = await db.rpc('change_account_password',{p_user_id:account.id,p_new_hash:hash,p_expected_hash:null});
  if (error || data !== true) throw new Error('Não foi possível trocar a senha. Nenhuma credencial foi exibida ou salva em arquivo.');
  process.stdout.write('Senha administrativa alterada; sessões anteriores revogadas. Entre novamente no aplicativo atualizado.\n');
} finally { prompt.close(); }

import { createClient } from '@supabase/supabase-js';
import { databaseFetch } from '@/lib/observability';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Custom HTTP-only authentication: only our server may access private tables.
if (url && !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY é obrigatória no servidor.');
if (process.env.VERCEL && (!url || !key)) throw new Error('Configure o Supabase antes do deploy.');

export const supabase = url && key
  ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: {fetch:databaseFetch} })
  : null;

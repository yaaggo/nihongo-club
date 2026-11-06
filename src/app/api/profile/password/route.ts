import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { hashPassword, validatePassword, verifyPassword } from '@/lib/auth/session';
import { getUserById, updateUserPassword } from '@/lib/db';

export const runtime = 'nodejs';
const headers = { 'Cache-Control': 'no-store' };

// Limite simples contra tentativa de adivinhar a senha atual: 5 erros por 10 minutos, por conta.
const WINDOW_MS = 10 * 60_000, MAX_FAILURES = 5;
const failures = new Map<string, number[]>();
const recent = (id: string, now: number) => (failures.get(id) ?? []).filter(t => now - t < WINDOW_MS);

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('sec-fetch-site') === 'cross-site') return NextResponse.json({ error: 'Origem inválida.' }, { status: 403, headers });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401, headers });
  try {
    const body = await request.json().catch(() => null) as { currentPassword?: unknown; newPassword?: unknown; confirmPassword?: unknown } | null;
    const { currentPassword, newPassword, confirmPassword } = body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || typeof confirmPassword !== 'string' || !currentPassword || currentPassword.length > 256 || newPassword.length > 256) {
      return NextResponse.json({ error: 'Preencha a senha atual, a nova senha e a confirmação.' }, { status: 400, headers });
    }
    const valid = validatePassword(newPassword, confirmPassword);
    if (!valid.valid) return NextResponse.json({ error: valid.error }, { status: 400, headers });
    if (newPassword === currentPassword) return NextResponse.json({ error: 'A nova senha precisa ser diferente da atual.' }, { status: 400, headers });
    const now = Date.now(), attempts = recent(user.id, now);
    if (attempts.length >= MAX_FAILURES) return NextResponse.json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' }, { status: 429, headers });
    const account = await getUserById(user.id);
    if (!account) return NextResponse.json({ error: 'Conta não encontrada.' }, { status: 404, headers });
    if (!verifyPassword(currentPassword, account.password_hash)) {
      failures.set(user.id, [...attempts, now]);
      return NextResponse.json({ error: 'A senha atual está incorreta.' }, { status: 403, headers });
    }
    failures.delete(user.id);
    if (!(await updateUserPassword(user.id, hashPassword(newPassword)))) return NextResponse.json({ error: 'Conta não encontrada.' }, { status: 404, headers });
    return NextResponse.json({ success: true }, { headers });
  } catch {
    return NextResponse.json({ error: 'Não foi possível trocar a senha agora. Tente novamente.' }, { status: 500, headers });
  }
}

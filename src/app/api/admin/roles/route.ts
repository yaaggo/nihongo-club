import { NextResponse } from 'next/server';
import { isAdministrator } from '@/lib/auth/admin';
import { getCurrentUser } from '@/lib/auth/get-user';
import { USER_ROLES } from '@/lib/auth/roles';
import { listAccountRoles, setAccountRole } from '@/lib/db';
import type { UserRole } from '@/types';

const forbidden = () => NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });

/** Lista as contas com o cargo de cada uma. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || !isAdministrator(user)) return forbidden();
  try { return NextResponse.json({ accounts: await listAccountRoles() }, { headers: { 'Cache-Control': 'no-store' } }); }
  catch { return NextResponse.json({ error: 'Não foi possível listar as contas.' }, { status: 503 }); }
}

/** Define o cargo de uma conta: `{ userId, role: 'student' | 'teacher' }`. Contas administrativas não mudam de cargo. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || !isAdministrator(user)) return forbidden();
  const body = await req.json().catch(() => null) as { userId?: unknown; role?: unknown } | null;
  if (typeof body?.userId !== 'string' || !USER_ROLES.includes(body.role as UserRole)) {
    return NextResponse.json({ error: 'Informe a conta e um cargo válido (aluno ou professor).' }, { status: 400 });
  }
  try {
    const target = (await listAccountRoles()).find((account) => account.id === body.userId);
    if (!target) return NextResponse.json({ error: 'Conta não encontrada.' }, { status: 404 });
    if (isAdministrator(target)) return NextResponse.json({ error: 'A conta administrativa não tem cargo de aluno ou professor.' }, { status: 400 });
    await setAccountRole(target.id, body.role as UserRole);
    return NextResponse.json({ success: true, id: target.id, role: body.role });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Não foi possível alterar o cargo.' }, { status: 500 });
  }
}

import type { SessionUser, User } from '@/types';

// Reserved account, provisioned by migration; registration cannot claim this name.
export function isAdministrator(user: Pick<SessionUser | User, 'username'> | null | undefined): boolean {
  const name = user?.username?.toLowerCase();
  return name === 'admin' || name === 'adm';
}

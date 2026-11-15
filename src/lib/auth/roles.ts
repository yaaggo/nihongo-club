import type { SessionUser, User, UserRole } from '@/types';
import { isAdministrator } from './admin';

export const USER_ROLES: readonly UserRole[] = ['student', 'teacher'];
export const ROLE_LABEL: Record<UserRole, string> = { student: 'Aluno', teacher: 'Professor' };

type WithRole = Pick<SessionUser | User, 'username'> & { role?: UserRole | string | null };
export const isTeacher = (user: WithRole | null | undefined) => user?.role === 'teacher';
/** Quem disputa rankings, RP e recordes. */
export const competesInLeaderboards = (user: WithRole | null | undefined) => !!user && !isAdministrator(user) && !isTeacher(user);

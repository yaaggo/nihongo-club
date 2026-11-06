import type { SessionUser, User, UserRole } from '@/types';
import { isAdministrator } from './admin';

export const USER_ROLES: readonly UserRole[] = ['student', 'teacher'];
export const ROLE_LABEL: Record<UserRole, string> = { student: 'Aluno', teacher: 'Professor' };

type WithRole = Pick<SessionUser | User, 'username'> & { role?: UserRole | string | null };
export const isTeacher = (user: WithRole | null | undefined) => user?.role === 'teacher';
/** Quem disputa classificações (rankings, RP, recordes e duelos): nem a conta administrativa nem professores. */
export const competesInLeaderboards = (user: WithRole | null | undefined) => !!user && !isAdministrator(user) && !isTeacher(user);

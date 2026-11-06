import { describe, expect, it } from 'vitest';
import { ROLE_LABEL, USER_ROLES, competesInLeaderboards, isTeacher } from '../roles';

describe('cargos', () => {
  it('só existem aluno e professor, com rótulos em português', () => {
    expect(USER_ROLES).toEqual(['student', 'teacher']);
    expect(ROLE_LABEL).toEqual({ student: 'Aluno', teacher: 'Professor' });
  });
  it('professor é quem tem o cargo teacher; sem cargo definido é aluno', () => {
    expect(isTeacher({ username: 'ana', role: 'teacher' })).toBe(true);
    expect(isTeacher({ username: 'ana', role: 'student' })).toBe(false);
    expect(isTeacher({ username: 'ana' })).toBe(false);
    expect(isTeacher(null)).toBe(false);
  });
  it('só alunos disputam classificações: nem professores nem a conta administrativa', () => {
    expect(competesInLeaderboards({ username: 'ana', role: 'student' })).toBe(true);
    expect(competesInLeaderboards({ username: 'ana' })).toBe(true);
    expect(competesInLeaderboards({ username: 'ana', role: 'teacher' })).toBe(false);
    expect(competesInLeaderboards({ username: 'Admin', role: 'student' })).toBe(false);
    expect(competesInLeaderboards(undefined)).toBe(false);
  });
});

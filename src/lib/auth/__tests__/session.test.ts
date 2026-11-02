import { describe, it, expect } from 'vitest';
import {
  validateUsername,
  validatePassword,
  getInternalEmail,
  hashPassword,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
} from '../session';

describe('Auth Session & Validation', () => {
  describe('validateUsername', () => {
    it('accepts valid usernames', () => {
      expect(validateUsername('yago_dev').valid).toBe(true);
      expect(validateUsername('sakura123').valid).toBe(true);
      expect(validateUsername('Kenji_99').valid).toBe(true);
    });

    it('rejects short usernames', () => {
      const res = validateUsername('yo');
      expect(res.valid).toBe(false);
      expect(res.error).toContain('mínimo 3');
    });

    it('rejects usernames with invalid characters', () => {
      expect(validateUsername('user@name').valid).toBe(false);
      expect(validateUsername('user name').valid).toBe(false);
      expect(validateUsername('user!#$').valid).toBe(false);
    });
  });

  describe('validatePassword', () => {
    it('accepts valid passwords', () => {
      expect(validatePassword('secret123', 'secret123').valid).toBe(true);
    });

    it('rejects passwords shorter than 6 characters', () => {
      const res = validatePassword('12345', '12345');
      expect(res.valid).toBe(false);
      expect(res.error).toContain('pelo menos 6');
    });

    it('rejects mismatched password confirmation', () => {
      const res = validatePassword('secret123', 'different');
      expect(res.valid).toBe(false);
      expect(res.error).toContain('não coincidem');
    });
  });

  describe('getInternalEmail', () => {
    it('generates deterministic RFC-compliant email without leaking or needing user email', () => {
      expect(getInternalEmail('yago_san')).toBe('yago_san@nihongo.local');
      expect(getInternalEmail('Kenji99')).toBe('kenji99@nihongo.local');
    });
  });

  describe('Password Hashing & Verification', () => {
    it('hashes and securely verifies matching password', () => {
      const password = 'SuperSecretPassword_2026';
      const hash = hashPassword(password);
      expect(hash).toContain(':');
      expect(verifyPassword(password, hash)).toBe(true);
    });

    it('rejects wrong password', () => {
      const hash = hashPassword('correct_pass');
      expect(verifyPassword('wrong_pass', hash)).toBe(false);
    });
  });

  describe('Session Token Sign & Verify', () => {
    it('creates and verifies a valid signed session token', () => {
      const user = {
        id: 'usr_123',
        username: 'yago_san',
        display_name: 'Yago',
        avatar_url: null,
      };

      const token = createSessionToken(user);
      expect(token).toBeDefined();

      const verified = verifySessionToken(token);
      expect(verified).not.toBeNull();
      expect(verified?.id).toBe('usr_123');
      expect(verified?.username).toBe('yago_san');
      expect(verified?.display_name).toBe('Yago');
    });

    it('rejects tampered session tokens', () => {
      const user = {
        id: 'usr_123',
        username: 'yago_san',
        display_name: 'Yago',
        avatar_url: null,
      };
      const token = createSessionToken(user);
      const tampered = token.slice(0, -4) + 'abcd';
      expect(verifySessionToken(tampered)).toBeNull();
    });
  });
});

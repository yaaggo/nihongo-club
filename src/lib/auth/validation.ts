/** Shared by the forms and server. Passwords are never trimmed or normalized. */
export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 256;
export const USERNAME_MAX_LENGTH = 20;
export type ValidationResult = { valid: boolean; error?: string };

export function validateUsername(username: unknown): ValidationResult {
  if (typeof username !== 'string' || !username.trim()) return { valid: false, error: 'O nome de usuário é obrigatório.' };
  const value = username.trim();
  if (value.length < 3) return { valid: false, error: 'O nome de usuário deve ter no mínimo 3 caracteres.' };
  if (value.length > USERNAME_MAX_LENGTH) return { valid: false, error: 'O nome de usuário deve ter no máximo 20 caracteres.' };
  if (!/^[a-zA-Z0-9_]+$/.test(value)) return { valid: false, error: 'O nome de usuário pode conter apenas letras, números e underline (_).' };
  return { valid: true };
}

export function validatePassword(password: unknown, confirmPassword?: unknown): ValidationResult {
  if (typeof password !== 'string' || !password) return { valid: false, error: 'A senha é obrigatória.' };
  if (password.length < PASSWORD_MIN_LENGTH) return { valid: false, error: 'A senha deve conter pelo menos 6 caracteres.' };
  if (password.length > PASSWORD_MAX_LENGTH) return { valid: false, error: 'A senha deve conter no máximo 256 caracteres.' };
  if (confirmPassword !== undefined && (typeof confirmPassword !== 'string' || password !== confirmPassword)) return { valid: false, error: 'As senhas não coincidem.' };
  return { valid: true };
}

export function validateDisplayName(value: unknown): ValidationResult {
  if (typeof value !== 'string' || value.trim().length < 2 || value.trim().length > 50) return { valid: false, error: 'Use um nome entre 2 e 50 caracteres.' };
  return { valid: true };
}

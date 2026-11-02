import { describe, it, expect, beforeEach } from 'vitest';
import { getUserCharacterMnemonics, saveUserCharacterMnemonic } from '../index';

describe('User Character Mnemonics Store', () => {
  const userId = 'test-user-mnemonics-123';
  const charA = 'hiragana-a';
  const charI = 'hiragana-i';

  beforeEach(async () => {
    // Clear test data
    await saveUserCharacterMnemonic(userId, charA, '');
    await saveUserCharacterMnemonic(userId, charI, '');
  });

  it('returns empty record when no custom mnemonics exist', async () => {
    const result = await getUserCharacterMnemonics(userId, [charA, charI]);
    expect(result).toEqual({});
  });

  it('saves and retrieves custom mnemonics for specific characters', async () => {
    await saveUserCharacterMnemonic(userId, charA, 'Parece uma pessoa apontando para o céu');
    await saveUserCharacterMnemonic(userId, charI, 'Parece duas agulhas de tricô');

    const result = await getUserCharacterMnemonics(userId, [charA, charI]);
    expect(result[charA]).toBe('Parece uma pessoa apontando para o céu');
    expect(result[charI]).toBe('Parece duas agulhas de tricô');
  });

  it('removes or clears mnemonic if empty string is passed', async () => {
    await saveUserCharacterMnemonic(userId, charA, 'Minha dica');
    let result = await getUserCharacterMnemonics(userId, [charA]);
    expect(result[charA]).toBe('Minha dica');

    await saveUserCharacterMnemonic(userId, charA, '   ');
    result = await getUserCharacterMnemonics(userId, [charA]);
    expect(result[charA]).toBeUndefined();
  });
});

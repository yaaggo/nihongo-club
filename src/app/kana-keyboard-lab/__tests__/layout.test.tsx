import { afterEach, describe, expect, it, vi } from 'vitest';
import KanaKeyboardLabLayout, { kanaKeyboardLabEnabled } from '../layout';

afterEach(() => vi.unstubAllEnvs());

describe('laboratório do teclado de kana só em desenvolvimento', () => {
  it('liga em desenvolvimento e em teste, desliga em produção', () => {
    expect(kanaKeyboardLabEnabled('development')).toBe(true);
    expect(kanaKeyboardLabEnabled('test')).toBe(true);
    expect(kanaKeyboardLabEnabled('production')).toBe(false);
  });

  it('em produção o layout responde 404 e não renderiza a página', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => KanaKeyboardLabLayout({ children: 'conteúdo' })).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
  });

  it('fora de produção entrega a página', () => {
    expect(KanaKeyboardLabLayout({ children: 'conteúdo' })).toBe('conteúdo');
  });
});

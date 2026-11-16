import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SettingsPanel } from '../SettingsPanel';
import { getKanaKeyboardEnabled, resetKanaKeyboardCache } from '@/lib/exercises/kana-keyboard-settings';
import { getSfxSettings, resetSfxCache } from '@/lib/audio/sfx';
import { getVoiceSettings, resetVoiceCache } from '@/lib/audio/voice-settings';

beforeEach(() => { localStorage.clear(); resetSfxCache(); resetVoiceCache(); resetKanaKeyboardCache(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('configurações do menu da foto', () => {
  it('efeitos: liga/desliga e muda o volume na hora, guardando só neste aparelho', () => {
    render(<SettingsPanel/>);
    const toggle = screen.getByRole('switch', { name: /Efeitos sonoros/ });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(toggle);
    expect(getSfxSettings().enabled).toBe(false);
    expect(screen.getByRole('slider', { name: 'Volume dos efeitos sonoros' }).getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(toggle);
    const slider = screen.getByRole('slider', { name: 'Volume dos efeitos sonoros' });
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(getSfxSettings().volume).toBeCloseTo(0.55);
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(getSfxSettings().volume).toBe(0);
  });

  it('voz japonesa tem liga/desliga e volume próprios, sem mexer nos efeitos', () => {
    vi.stubGlobal('speechSynthesis', undefined);
    vi.stubGlobal('Audio', undefined);
    render(<SettingsPanel/>);
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Volume da voz japonesa' }), { key: 'PageDown' });
    expect(getVoiceSettings().volume).toBeCloseTo(0.9);
    expect(getSfxSettings().volume).toBe(0.6);
    fireEvent.click(screen.getByRole('switch', { name: /Voz que pronuncia/ }));
    expect(getVoiceSettings().enabled).toBe(false);
    expect(getSfxSettings().enabled).toBe(true);
    expect(screen.getByRole('slider', { name: 'Volume da voz japonesa' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('teclado de kana vem ligado, desliga para voltar à grade e liga de novo', () => {
    render(<SettingsPanel/>);
    const toggle = screen.getByRole('switch', { name: /teclado de kana/i });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(toggle);
    expect(getKanaKeyboardEnabled()).toBe(false);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(getKanaKeyboardEnabled()).toBe(true);
  });
});

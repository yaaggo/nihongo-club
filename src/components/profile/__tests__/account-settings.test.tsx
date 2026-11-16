import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { KanaKeyboardSettings, PasswordChange, SoundSettings } from '../AccountSettings';
import { getKanaKeyboardEnabled, resetKanaKeyboardCache } from '@/lib/exercises/kana-keyboard-settings';
import { getSfxSettings, resetSfxCache } from '@/lib/audio/sfx';
import { getVoiceSettings, resetVoiceCache } from "@/lib/audio/voice-settings";

beforeEach(() => { localStorage.clear(); resetSfxCache(); resetVoiceCache(); resetKanaKeyboardCache(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = () => screen.getByRole('button', { name: 'Salvar nova senha' });

describe('trocar senha no editar perfil', () => {
  it('só envia com tudo preenchido e confirmação igual, e mostra o erro do servidor', async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, json: async () => ({ error: 'A senha atual está incorreta.' }) }));
    vi.stubGlobal('fetch', fetchMock);
    render(<PasswordChange/>);
    fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));
    fireEvent.click(save());
    expect(screen.getByRole('alert').textContent).toMatch(/Preencha/);
    type('Senha atual', 'antiga1'); type('Nova senha', 'nova-senha'); type('Confirmar nova senha', 'diferente');
    fireEvent.click(save());
    expect(screen.getByRole('alert').textContent).toMatch(/não coincidem/);
    expect(fetchMock).not.toHaveBeenCalled();
    type('Confirmar nova senha', 'nova-senha');
    await act(async () => { fireEvent.click(save()); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const sent = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(JSON.parse(sent.body as string)).toEqual({ currentPassword: 'antiga1', newPassword: 'nova-senha', confirmPassword: 'nova-senha' });
    expect(screen.getByRole('alert').textContent).toBe('A senha atual está incorreta.');
  });
  it('depois de trocar, fecha o formulário, limpa os campos e avisa o sucesso', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ success: true }) })));
    render(<PasswordChange/>);
    fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));
    type('Senha atual', 'antiga1'); type('Nova senha', 'nova-senha'); type('Confirmar nova senha', 'nova-senha');
    await act(async () => { fireEvent.click(save()); });
    expect(screen.getByRole('status').textContent).toMatch(/alterada/);
    expect(screen.queryByLabelText('Senha atual')).toBeNull();
  });
  it('Enter nos campos de senha não envia o formulário do perfil', () => {
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(<form onSubmit={submit}><PasswordChange/></form>);
    fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }));
    fireEvent.keyDown(screen.getByLabelText('Senha atual'), { key: 'Enter' });
    expect(submit).not.toHaveBeenCalled();
  });
});

describe('sons no editar perfil', () => {
  it('liga/desliga e muda o volume na hora, guardando só neste aparelho', () => {
    render(<SoundSettings/>);
    const toggle = screen.getByRole('switch', { name: /Efeitos sonoros/ }) as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    fireEvent.click(toggle);
    expect(getSfxSettings().enabled).toBe(false);
    expect((screen.getByLabelText('Volume dos efeitos sonoros') as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(toggle);
    fireEvent.change(screen.getByLabelText('Volume dos efeitos sonoros'), { target: { value: '30' } });
    expect(getSfxSettings().volume).toBe(0.3);
  });
  it('voz japonesa tem liga/desliga e volume próprios, sem mexer nos efeitos', () => {
    vi.stubGlobal('speechSynthesis', undefined);
    vi.stubGlobal('Audio', undefined);
    render(<SoundSettings/>);
    const voiceToggle = screen.getByRole('switch', { name: /Voz que pronuncia/ }) as HTMLInputElement;
    expect(voiceToggle.checked).toBe(true);
    fireEvent.change(screen.getByLabelText('Volume da voz japonesa'), { target: { value: '40' } });
    expect(getVoiceSettings().volume).toBe(0.4);
    expect(getSfxSettings().volume).toBe(0.6);
    fireEvent.change(screen.getByLabelText('Volume dos efeitos sonoros'), { target: { value: '20' } });
    expect(getVoiceSettings().volume).toBe(0.4);
    fireEvent.click(voiceToggle);
    expect(getVoiceSettings().enabled).toBe(false);
    expect(getSfxSettings().enabled).toBe(true);
    expect((screen.getByLabelText('Volume da voz japonesa') as HTMLInputElement).disabled).toBe(true);
    expect(JSON.parse(localStorage.getItem('nihongo-voice')!)).toEqual({ enabled: false, volume: 0.4, voice: 'feminina' });
  });
});

describe('teclado de kana no editar perfil', () => {
  it('vem ligado, desliga na hora para voltar à grade e liga de novo', () => {
    render(<KanaKeyboardSettings/>);
    const toggle = screen.getByRole('switch', { name: /teclado de kana/i }) as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    fireEvent.click(toggle);
    expect(toggle.checked).toBe(false);
    expect(getKanaKeyboardEnabled()).toBe(false);
    fireEvent.click(toggle);
    expect(toggle.checked).toBe(true);
    expect(getKanaKeyboardEnabled()).toBe(true);
  });
});

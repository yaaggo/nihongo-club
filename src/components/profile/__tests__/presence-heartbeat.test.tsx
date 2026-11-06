import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { PresenceHeartbeat } from '../PresenceHeartbeat';

let pathname = '/stage/hiragana';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

const fetchMock = vi.fn();
const bodies = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body as string) as { seconds: number });
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-06T12:00:00Z'));
  pathname = '/stage/hiragana';
  fetchMock.mockReset().mockResolvedValue({ status: 200 });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('batimento de presença e tempo de estudo', () => {
  it('manda uma única requisição por minuto com os segundos em que a pessoa mexeu na página', async () => {
    render(<PresenceHeartbeat />);
    expect(fetchMock).toHaveBeenCalledTimes(1);               // ao abrir: presença, 0 s
    expect(bodies()[0].seconds).toBe(0);
    await act(async () => { vi.advanceTimersByTime(30_000); window.dispatchEvent(new Event('pointerdown')); vi.advanceTimersByTime(30_000); });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(bodies()[1].seconds).toBe(60);
  });
  it('para de contar quando a pessoa fica parada (mais de 90 s sem gestos)', async () => {
    render(<PresenceHeartbeat />);
    await act(async () => { vi.advanceTimersByTime(60_000); });
    await act(async () => { vi.advanceTimersByTime(60_000); });
    expect(bodies().map((b) => b.seconds)).toEqual([0, 60, 30]);
  });
  it('não envia nada nas páginas sem conta', async () => {
    pathname = '/login';
    render(<PresenceHeartbeat />);
    await act(async () => { vi.advanceTimersByTime(120_000); });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('ao sair da aba, envia só o tempo que sobrou, sem renovar a presença', async () => {
    const beacon = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true });
    render(<PresenceHeartbeat />);
    await act(async () => { vi.advanceTimersByTime(20_000); });
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    expect(beacon).toHaveBeenCalledTimes(1);
    const blob = beacon.mock.calls[0][1] as Blob;
    expect(JSON.parse(await blob.text())).toEqual({ seconds: 20, presence: false });
  });
  it('depois de um 401 (sessão encerrada) para de tentar até trocar de página', async () => {
    fetchMock.mockResolvedValue({ status: 401 });
    const view = render(<PresenceHeartbeat />);
    await act(async () => { await Promise.resolve(); vi.advanceTimersByTime(60_000); });
    await act(async () => { vi.advanceTimersByTime(60_000); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    pathname = '/profile';
    view.rerender(<PresenceHeartbeat />);
    await act(async () => { vi.advanceTimersByTime(60_000); });
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
  });
});

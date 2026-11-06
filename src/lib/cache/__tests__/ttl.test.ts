import { describe, expect, it, vi } from 'vitest';
import { createTtlCache } from '../ttl';

const deferred = <T,>() => { let resolve!: (value: T) => void; const promise = new Promise<T>((r) => { resolve = r; }); return { promise, resolve }; };

describe('createTtlCache', () => {
  it('carrega uma vez e reutiliza até o prazo vencer', async () => {
    let time = 0; const load = vi.fn(async () => ({ n: load.mock.calls.length }));
    const cache = createTtlCache(load, 30_000, () => time);
    const first = await cache.get();
    time = 29_999; expect(await cache.get()).toBe(first);
    expect(load).toHaveBeenCalledTimes(1);
    time = 30_000; expect(await cache.get()).not.toBe(first);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('leituras simultâneas esperam a mesma carga', async () => {
    const gate = deferred<string>(); const load = vi.fn(() => gate.promise);
    const cache = createTtlCache(load, 1000);
    const reads = [cache.get(), cache.get(), cache.get()];
    gate.resolve('conteúdo');
    expect(await Promise.all(reads)).toEqual(['conteúdo', 'conteúdo', 'conteúdo']);
    expect(load).toHaveBeenCalledTimes(1);
  });
  it('não guarda erro: a leitura seguinte tenta de novo', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('banco fora')).mockResolvedValueOnce('ok');
    const cache = createTtlCache(load, 1000);
    await expect(cache.get()).rejects.toThrow('banco fora');
    expect(await cache.get()).toBe('ok');
  });
  it('invalidar força nova carga e descarta uma carga antiga ainda em andamento', async () => {
    const old = deferred<string>(); const load = vi.fn().mockReturnValueOnce(old.promise).mockResolvedValue('novo');
    const cache = createTtlCache(load, 60_000);
    const stale = cache.get();
    cache.invalidate();
    expect(await cache.get()).toBe('novo');
    old.resolve('antigo');
    expect(await stale).toBe('antigo');          // quem já esperava recebe o que pediu...
    expect(await cache.get()).toBe('novo');      // ...mas o valor antigo não fica guardado
    expect(load).toHaveBeenCalledTimes(2);
  });
});

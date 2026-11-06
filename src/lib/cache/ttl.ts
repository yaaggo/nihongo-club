/**
 * Cache de um único valor com validade curta, compartilhado entre requisições do mesmo processo.
 * - Leituras simultâneas durante a carga esperam a mesma promessa (nada de carga em dobro).
 * - Erro de carga nunca fica guardado: a próxima leitura tenta de novo.
 * - `invalidate()` descarta o valor e também ignora uma carga que ainda estava em andamento (ela pode ser anterior a uma edição).
 */
export function createTtlCache<T>(load: () => Promise<T>, ttlMs: number, now: () => number = Date.now) {
  let stored: { data: T; at: number } | null = null;
  let inflight: Promise<T> | null = null;
  let generation = 0;
  return {
    get(): Promise<T> {
      if (stored && now() - stored.at < ttlMs) return Promise.resolve(stored.data);
      if (inflight) return inflight;
      const started = generation;
      const promise: Promise<T> = load().then((data) => {
        if (started === generation) stored = { data, at: now() };
        return data;
      }).finally(() => { if (inflight === promise) inflight = null; });
      inflight = promise;
      return promise;
    },
    invalidate() { generation++; stored = null; inflight = null; },
  };
}

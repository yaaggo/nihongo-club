"use client";
import { useEffect, useState } from "react";
import { extractPaths, SVG_SIZE } from "@/lib/writing/svg";
type Drawing = {
  user_id: string;
  module_id: string;
  character_id: string;
  phase: string;
  svg: string;
  display_name: string;
  username: string;
  kana: string;
  updated_at?: string;
};
type Result = {
  drawings: Drawing[];
  hasMore: boolean;
  people: { id: string; display_name: string; username: string }[];
  characters: { id: string; kana: string; romaji: string }[];
};
const phases: Record<string, string> = {
  trace: "Siga o traço",
  copy: "Copie",
  memory: "De cabeça",
};
export function StudentDrawingsView({
  refreshVersion = 0,
}: {
  refreshVersion?: number;
}) {
  const [result, setResult] = useState<Result | null>(null);
  const [resultKey, setResultKey] = useState("");
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const [person, setPerson] = useState("");
  const [character, setCharacter] = useState("");
  const [phase, setPhase] = useState("");
  const [page, setPage] = useState(0);
  const requestKey = JSON.stringify([person, character, phase, page, retry, refreshVersion]);
  const error = failure && failure.key === requestKey ? failure.message : "";
  const loading = resultKey !== requestKey && !error;
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({
      person,
      character,
      phase,
      page: String(page),
    });
    fetch(`/api/admin/drawings?${query}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        if (!controller.signal.aborted) {
          setResult(body);
          setResultKey(requestKey);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setFailure({ key: requestKey, message: e instanceof Error ? e.message : "Falha de conexão." });
        }
      });
    return () => controller.abort();
  }, [person, character, phase, page, retry, refreshVersion, requestKey]);
  return (
    <section className="space-y-5">
      <header>
        <h2 className="text-xl font-semibold">Caligrafia</h2>
        <p className="mt-1 text-sm text-[#aaa]">
          Desenhos salvos nas três fases. A forma não é avaliada
          automaticamente.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">
          Pessoa
          <select
            className="admin-input mt-1"
            value={person}
            onChange={(e) => {
              setPerson(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Todas</option>
            {result?.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.display_name} (@{p.username})
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Kana
          <select
            className="admin-input mt-1"
            value={character}
            onChange={(e) => {
              setCharacter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Todos</option>
            {result?.characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.kana} ({c.romaji})
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Fase
          <select
            className="admin-input mt-1"
            value={phase}
            onChange={(e) => {
              setPhase(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Todas</option>
            {Object.entries(phases).map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <p role="alert">
          {error}{" "}
          <button
            className="admin-button"
            onClick={() => setRetry((n) => n + 1)}
          >
            Tentar novamente
          </button>
        </p>
      ) : loading || !result ? (
        <p role="status">Carregando desenhos…</p>
      ) : (
        <>
          {!result.drawings.length ? (
            <p className="text-sm text-[#aaa]">Nenhum desenho encontrado.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {result.drawings.map((d) => (
                <article
                  key={`${d.user_id}|${d.module_id}|${d.character_id}|${d.phase}`}
                  className="rounded-2xl border border-white/10 bg-[#161419]/75 p-4"
                >
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="font-medium">{d.display_name}</p>
                      <p className="text-xs text-[#aaa]">
                        @{d.username} · {phases[d.phase] ?? d.phase}
                      </p>
                    </div>
                    <span className="text-xl">{d.kana}</span>
                  </div>
                  <svg
                    className="mx-auto mt-3 h-40 w-40 rounded-xl bg-white/5 text-[#f0e8e2]"
                    viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                    fill="currentColor"
                    role="img"
                    aria-label={`Desenho de ${d.kana} por ${d.display_name}`}
                  >
                    {(extractPaths(d.svg) ?? []).map((path, i) => (
                      <path key={i} d={path} />
                    ))}
                  </svg>
                  {d.updated_at && (
                    <p className="mt-2 text-xs text-[#aaa]">
                      Salvo em{" "}
                      {new Date(d.updated_at).toLocaleDateString("pt-BR")}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
          <div className="flex gap-3">
            <button
              className="admin-button"
              disabled={!page}
              onClick={() => setPage((n) => n - 1)}
            >
              Anterior
            </button>
            <span>Página {page + 1}</span>
            <button
              className="admin-button"
              disabled={!result.hasMore}
              onClick={() => setPage((n) => n + 1)}
            >
              Próxima
            </button>
          </div>
        </>
      )}
    </section>
  );
}

"use client";
import { useEffect, useState } from "react";
import type { Exercise } from "@/types";
import type { PersistedJourneyConfig } from "@/lib/journey/config";
import { DEFAULT_ANCHORS } from "@/lib/journey/steps";

export function JourneyEditor({
  moduleId,
  exercises,
}: {
  moduleId: string;
  exercises: Exercise[];
}) {
  const [config, setConfig] = useState<PersistedJourneyConfig | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/admin/module-journey/${moduleId}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok)
          throw new Error(data.error || "Não foi possível carregar a jornada.");
        if (!controller.signal.aborted) setConfig(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setMessage(error.message);
      });
    return () => controller.abort();
  }, [moduleId]);
  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch(`/api/admin/module-journey/${moduleId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível salvar.");
      setMessage(
        "Jornada salva. As alterações já estão disponíveis para os alunos.",
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }
  if (!config)
    return (
      <p role="status" className="text-sm text-[#aaa]">
        {message || "Carregando jornada…"}
      </p>
    );
  return (
    <div className="space-y-4">
      <div>
        <h4 className="font-semibold">Etapas da jornada</h4>
        <p className="text-xs text-[#a6a3aa] mt-1">
          Edite os títulos, as instruções e os exercícios de cada etapa. A ordem
          define a progressão do aluno.
        </p>
      </div>
      {!config.steps.length && (
        <p className="text-sm text-[#c49a5a]">
          Este módulo ainda precisa de uma jornada e exercícios.
        </p>
      )}
      {config.steps.map((step, i) => (
        <fieldset
          key={step.key}
          className="rounded-xl border border-white/10 p-4 space-y-3"
        >
          <legend className="px-2 text-sm text-[#ce858b]">
            {i + 1}. {step.key === "summit" ? "Desafio final" : step.title}
          </legend>
          <label className="block text-xs text-[#aaa]">
            Título
            <input
              className="admin-input mt-1"
              value={step.title}
              maxLength={120}
              onChange={(e) =>
                setConfig({
                  ...config,
                  steps: config.steps.map((s, n) =>
                    n === i ? { ...s, title: e.target.value } : s,
                  ),
                })
              }
            />
          </label>
          <label className="block text-xs text-[#aaa]">
            Instruções
            <textarea
              className="admin-input mt-1"
              value={step.description}
              maxLength={1000}
              onChange={(e) =>
                setConfig({
                  ...config,
                  steps: config.steps.map((s, n) =>
                    n === i ? { ...s, description: e.target.value } : s,
                  ),
                })
              }
            />
          </label>
          {step.exerciseId && (
            <label className="block text-xs text-[#aaa]">
              Exercício
              <select
                className="admin-input mt-1"
                value={step.exerciseId}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    steps: config.steps.map((s, n) =>
                      n === i ? { ...s, exerciseId: e.target.value } : s,
                    ),
                  })
                }
              >
                {exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-3">
        <button
          className="admin-button"
          disabled={saving || !config.steps.length}
          onClick={save}
        >
          {saving ? "Salvando…" : "Salvar jornada"}
        </button>
        <button
          className="admin-button"
          onClick={() =>
            setConfig({
              ...config,
              steps: config.steps.map((s, i) => ({
                ...s,
                coords: DEFAULT_ANCHORS[i] ?? s.coords,
              })),
            })
          }
        >
          Usar posições padrão
        </button>
      </div>
      <p role="status" className="text-sm text-[#ce858b]">
        {message}
      </p>
    </div>
  );
}

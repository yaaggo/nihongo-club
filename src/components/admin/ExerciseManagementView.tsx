"use client";

import React, { useState } from "react";
import { AdminDialog } from "./AdminDialog";
import type { Module, Exercise } from "@/types";
import { Sliders, Save, Edit2, Sparkles, ArrowRight } from "lucide-react";

interface ExerciseManagementViewProps {
  modules: Module[];
  exercises: Exercise[];
  onRefresh: () => void;
  onJumpToSandbox?: (kindOrType: string) => void;
}

export function ExerciseManagementView({
  modules,
  exercises,
  onRefresh,
  onJumpToSandbox,
}: ExerciseManagementViewProps) {
  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    modules[0]?.id || "",
  );
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    question_count: 8,
    is_available: true,
  });

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState("");

  const activeModule =
    modules.find((m) => m.id === selectedModuleId) || modules[0];
  const moduleExercises = exercises.filter(
    (e) => e.module_id === activeModule?.id,
  );

  function startEditing(ex: Exercise) {
    setEditingExercise(ex);
    setForm({
      title: ex.title,
      description: ex.description,
      question_count: ex.question_count,
      is_available: ex.is_available,
    });
    setSaveSuccess(false);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editingExercise || saving) return;
    setSaving(true);
    setSaveSuccess(false);
    setSaveError("");

    try {
      const res = await fetch(`/api/admin/exercises/${editingExercise.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!res.ok) throw new Error("Falha ao atualizar");

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
      onRefresh();
      setEditingExercise(null);
    } catch {
      setSaveError("Erro ao salvar alterações do exercício. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  const typeLabels: Record<string, { label: string; color: string }> = {
    romaji_to_char: {
      label: "Romaji ➔ Hiragana",
      color: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    },
    char_to_romaji: {
      label: "Hiragana ➔ Romaji",
      color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    },
    mixed: {
      label: "Desafio Misto (Ambos)",
      color: "bg-purple-500/15 text-purple-400 border-purple-500/30",
    },
    word: {
      label: "Palavras & Vocabulário",
      color: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    },
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* 1. Header & Seletor de Módulo */}
      <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444]">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">
                Configuração dos Exercícios por Módulo
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Ajuste quantidade de perguntas, textos instrutivos e
                disponibilidade na jornada
              </p>
            </div>
          </div>

          {/* Select de Módulo */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#9CA3AF]">Módulo:</span>
            <select
              value={selectedModuleId}
              onChange={(e) => {
                setSelectedModuleId(e.target.value);
                setEditingExercise(null);
              }}
              className="px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs font-semibold text-white focus:outline-none focus:border-[#EF4444]"
            >
              {modules.map((m) => (
                <option key={m.id} value={m.id} className="bg-[#121218]">
                  #{m.order_index} {m.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {saveSuccess && (
        <p role="status" className="text-sm text-emerald-300">
          Exercício salvo.
        </p>
      )}
      {/* 2. Grid de Exercícios do Módulo */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {moduleExercises.map((ex) => {
          const typeBadge = typeLabels[ex.exercise_type] || {
            label: ex.exercise_type,
            color: "bg-gray-500/15 text-gray-300 border-gray-500/30",
          };
          const isSelected = editingExercise?.id === ex.id;

          return (
            <div
              key={ex.id}
              className={`p-6 rounded-2xl border transition-all flex flex-col justify-between ${
                isSelected
                  ? "bg-[#181820] border-[#EF4444] shadow-[0_0_24px_rgba(239,68,68,0.2)]"
                  : "bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border-white/[0.08] hover:border-white/[0.16]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] px-2.5 py-0.5 rounded-md font-semibold border ${typeBadge.color}`}
                  >
                    {typeBadge.label}
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                        ex.is_available
                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                          : "bg-red-500/15 text-red-400 border border-red-500/30"
                      }`}
                    >
                      {ex.is_available ? "Liberado" : "Bloqueado"}
                    </span>
                    <button
                      onClick={() => startEditing(ex)}
                      className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-[#9CA3AF] hover:text-white transition-colors"
                      title="Editar Exercício"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h4 className="text-base font-bold text-white mt-3">
                  {ex.title}
                </h4>
                <p className="text-xs text-[#9CA3AF] mt-1.5 leading-relaxed">
                  {ex.description}
                </p>

                <div className="mt-4 p-3 rounded-xl bg-white/[0.02] border border-white/[0.05] grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[#9CA3AF] text-[11px]">Slug:</span>
                    <p className="font-mono text-white mt-0.5 truncate">
                      {ex.slug}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#9CA3AF] text-[11px]">
                      Questões por Rodada:
                    </span>
                    <p className="font-bold text-white mt-0.5">
                      {ex.question_count} perguntas
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-white/[0.06] flex items-center justify-between">
                <button
                  onClick={() => onJumpToSandbox?.(ex.exercise_type)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#EF4444] font-semibold hover:underline"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Ver Modelos no Sandbox
                  <ArrowRight className="w-3 h-3" />
                </button>

                <button
                  onClick={() => startEditing(ex)}
                  className="px-3.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-white border border-white/[0.1] transition-colors"
                >
                  Configurar
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. Modal de Edição de Exercício */}
      {editingExercise && (
        <AdminDialog
          title="Configurar exercício"
          onClose={() => !saving && setEditingExercise(null)}
        >
          <h3 className="text-lg font-bold text-white mb-1">
            Configurar Exercício
          </h3>
          {saveError && (
            <p role="alert" className="text-sm text-red-300">
              {saveError}
            </p>
          )}
          <p className="text-xs text-[#9CA3AF] mb-5">
            Edite parâmetros de gameplay e instruções pedagógicas
          </p>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                Título do Exercício
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                Descrição & Orientação
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Quantidade de Questões ({form.question_count})
                </label>
                <input
                  type="number"
                  min={3}
                  max={30}
                  value={form.question_count}
                  onChange={(e) =>
                    setForm({ ...form, question_count: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Status na Trilha
                </label>
                <label className="flex items-center gap-2 mt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_available}
                    onChange={(e) =>
                      setForm({ ...form, is_available: e.target.checked })
                    }
                    className="rounded accent-[#EF4444]"
                  />
                  <span className="text-xs text-white font-medium">
                    Disponível para os Alunos
                  </span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => !saving && setEditingExercise(null)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-white transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#EF4444] hover:bg-[#D9383A] text-xs font-semibold text-white shadow-lg shadow-[#EF4444]/20 transition-all"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? "Salvando..." : "Salvar Alterações"}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}
    </div>
  );
}

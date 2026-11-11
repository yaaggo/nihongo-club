"use client";
import { playJapaneseText } from "@/lib/audio/speech";

import React, { useState } from "react";
import { JourneyEditor } from "./JourneyEditor";
import { AdminDialog } from "./AdminDialog";
import { DAKUTEN_MODULE_ID } from "@/lib/journey/dakuten";
import { COMBO_LEGACY_MODULE_ID } from "@/lib/journey/combinacoes";
import type { Module, Character, Word, Stage, Exercise } from "@/types";
import { validWordExample } from "@/lib/content/word-validation";
import {
  Layers,
  Plus,
  Edit2,
  Trash2,
  X,
  BookOpen,
  Volume2,
  AlertCircle,
  ExternalLink,
  Languages,
  Sparkles,
} from "lucide-react";

interface ModuleManagementViewProps {
  stages: Stage[];
  modules: Module[];
  characters: Character[];
  words: Word[];
  exercises: Exercise[];
  onRefresh: () => void;
  initialModuleId?: string;
}

export function ModuleManagementView({
  stages,
  modules,
  characters,
  words,
  exercises,
  onRefresh,
  initialModuleId,
}: ModuleManagementViewProps) {
  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    initialModuleId || modules[0]?.id || "",
  );
  const [isCreatingModule, setIsCreatingModule] = useState(false);
  const [editingModule, setEditingModule] = useState<Module | null>(null);

  // Character modal states
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(
    null,
  );
  const [isCreatingCharacter, setIsCreatingCharacter] = useState(false);

  // Word modal states
  const [exampleOpen, setExampleOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<Word | null>(null);
  const [isCreatingWord, setIsCreatingWord] = useState(false);

  // Active subtab: 'characters' | 'words'
  const [contentTab, setContentTab] = useState<
    "characters" | "words" | "journey"
  >("characters");

  // Form states
  const [moduleForm, setModuleForm] = useState({
    stage_id: "hiragana",
    slug: "",
    title: "",
    description: "",
    order_index: 1,
    is_available: false,
  });

  const [charForm, setCharForm] = useState({
    japanese_character: "",
    romaji: "",
    pronunciation: "",
    mnemonic: "",
    stroke_count: 1,
  });

  const [wordForm, setWordForm] = useState({
    kana: "",
    romaji: "",
    meaning: "",
    aliases: "",
    kanji: "",
    example: null as Word["example"],
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [successMessage, setSuccessMessage] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const activeModule =
    modules.find((m) => m.id === selectedModuleId) || modules[0];
  const moduleCharacters = characters.filter(
    (c) => c.module_id === activeModule?.id,
  );
  const moduleWords = words.filter((w) => w.module_id === activeModule?.id);
  const moduleExercises = exercises.filter(
    (e) => e.module_id === activeModule?.id,
  );

  function playAudio(text: string) {
    playJapaneseText(text);
  }

  // Handle Create / Update Module
  async function handleSaveModule(e: React.FormEvent) {
    e.preventDefault();
    if (actionLoading) return;
    setActionLoading(true);
    setErrorMessage("");

    try {
      if (editingModule) {
        const res = await fetch(`/api/admin/modules/${editingModule.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(moduleForm),
        });
        if (!res.ok)
          throw new Error((await res.json()).error || "Erro ao atualizar");
      } else {
        const res = await fetch("/api/admin/modules", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(moduleForm),
        });
        if (!res.ok)
          throw new Error((await res.json()).error || "Erro ao criar");
      }

      setEditingModule(null);
      setIsCreatingModule(false);
      setSuccessMessage("Alterações salvas.");
      onRefresh();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Falha na requisição",
      );
    } finally {
      setActionLoading(false);
    }
  }

  // Handle Save Character
  async function handleSaveCharacter(e: React.FormEvent) {
    e.preventDefault();
    if (!activeModule || actionLoading) return;
    setActionLoading(true);
    setErrorMessage("");

    try {
      if (editingCharacter) {
        const res = await fetch("/api/admin/characters", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingCharacter.id, ...charForm }),
        });
        if (!res.ok)
          throw new Error(
            (await res.json()).error || "Erro ao atualizar caractere",
          );
      } else {
        const res = await fetch("/api/admin/characters", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            module_id: activeModule.id,
            ...charForm,
            order_index: moduleCharacters.length + 1,
          }),
        });
        if (!res.ok)
          throw new Error(
            (await res.json()).error || "Erro ao criar caractere",
          );
      }

      setEditingCharacter(null);
      setIsCreatingCharacter(false);
      setSuccessMessage("Alterações salvas.");
      onRefresh();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Falha na requisição",
      );
    } finally {
      setActionLoading(false);
    }
  }

  // Handle Delete Character
  async function handleDeleteCharacter(id: string) {
    if (!confirm("Deseja realmente excluir este caractere?")) return;
    setActionLoading(true);
    try {
      const res = await fetch(
        `/api/admin/characters?id=${encodeURIComponent(id)}`,
        {
          method: "DELETE",
        },
      );
      if (!res.ok) throw new Error("Erro ao excluir");
      setSuccessMessage("Alterações salvas.");
      onRefresh();
    } catch {
      alert("Falha ao excluir caractere");
    } finally {
      setActionLoading(false);
    }
  }

  // Handle Save Word
  async function handleSaveWord(e: React.FormEvent) {
    e.preventDefault();
    if (!activeModule || actionLoading) return;
    if (
      ![wordForm.kana, wordForm.romaji, wordForm.meaning].every((value) =>
        value.trim(),
      ) ||
      !validWordExample(wordForm.example)
    ) {
      setErrorMessage(
        "Preencha kana, romaji e significado. Para a frase, preencha todos os campos e inclua de 1 a 30 itens de vocabulário.",
      );
      setExampleOpen(true);
      return;
    }
    setActionLoading(true);
    setErrorMessage("");

    try {
      if (editingWord) {
        const res = await fetch("/api/admin/words", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingWord.id, ...wordForm }),
        });
        if (!res.ok)
          throw new Error(
            (await res.json()).error || "Erro ao atualizar palavra",
          );
      } else {
        const res = await fetch("/api/admin/words", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            module_id: activeModule.id,
            ...wordForm,
          }),
        });
        if (!res.ok)
          throw new Error((await res.json()).error || "Erro ao criar palavra");
      }

      setEditingWord(null);
      setIsCreatingWord(false);
      setSuccessMessage("Alterações salvas.");
      onRefresh();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Falha na requisição",
      );
    } finally {
      setActionLoading(false);
    }
  }

  // Handle Delete Word
  async function handleDeleteWord(id: string) {
    if (!confirm("Deseja realmente excluir esta palavra?")) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/admin/words?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Erro ao excluir");
      setSuccessMessage("Alterações salvas.");
      onRefresh();
    } catch {
      alert("Falha ao excluir palavra");
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* 1. Header com Módulos Cadastrados */}
      <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">
                Conteúdo e jornadas
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Gerencie módulos de aprendizagem, caracteres Hiragana e
                vocabulário associado
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              setModuleForm({
                stage_id: "hiragana",
                slug: "",
                title: "",
                description: "",
                order_index: modules.length + 1,
                is_available: false,
              });
              setEditingModule(null);
              setIsCreatingModule(true);
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EF4444] hover:bg-[#D9383A] text-white text-xs font-semibold shadow-lg shadow-[#EF4444]/20 transition-all hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4" />
            Novo módulo
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px] mb-3">
        <label className="block text-xs text-[#a6a3aa]">
          Buscar módulo
          <input
            className="admin-input mt-1"
            placeholder="Título ou etapa…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="block text-xs text-[#a6a3aa]">
          Status
          <select
            className="admin-input mt-1"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Todos</option>
            <option value="published">Publicados</option>
            <option value="draft">Rascunhos</option>
          </select>
        </label>
        </div>
        {successMessage && <p role="status" className="text-sm text-[#91b29b] mb-3">{successMessage}</p>}
        {/* Module picker */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-2">
          {modules
            .filter(
              (m) =>
                `${m.title} ${m.stage_id}`
                  .toLowerCase()
                  .includes(search.toLowerCase()) &&
                (statusFilter === "all" ||
                  m.is_available === (statusFilter === "published")),
            )
            .map((m) => {
              const isSelected = m.id === selectedModuleId;
              const cCount = characters.filter(
                (c) => c.module_id === m.id,
              ).length;
              const wCount = words.filter((w) => w.module_id === m.id).length;
              const eCount = exercises.filter(
                (e) => e.module_id === m.id,
              ).length;

              return (
                <div
                  key={m.id}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? "bg-[#EF4444]/10 border-[#EF4444] shadow-[0_0_20px_rgba(239,68,68,0.25)]"
                      : "bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.05] hover:border-white/[0.12]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#EF4444]">
                      Ordem #{m.order_index} • {m.stage_id}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          m.is_available
                            ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                            : "bg-gray-500/15 text-gray-400 border border-gray-500/30"
                        }`}
                      >
                        {m.id === DAKUTEN_MODULE_ID ||
                        m.id === COMBO_LEGACY_MODULE_ID
                          ? "Legado"
                          : m.is_available
                            ? "Publicado"
                            : "Rascunho"}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setModuleForm({
                            stage_id: m.stage_id,
                            slug: m.slug,
                            title: m.title,
                            description: m.description,
                            order_index: m.order_index,
                            is_available: m.is_available,
                          });
                          setEditingModule(m);
                          setIsCreatingModule(true);
                        }}
                        className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-[#9CA3AF] hover:text-white transition-colors"
                        title="Editar Módulo"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedModuleId(m.id)}
                    aria-pressed={isSelected}
                    className="block mt-2 text-left text-sm font-bold text-white underline-offset-4 hover:underline"
                  >
                    {m.title}
                  </button>
                  <p className="text-xs text-[#9CA3AF] line-clamp-1 mt-0.5">
                    {m.description}
                  </p>

                  <div className="flex items-center gap-3 mt-3 pt-3 border-t border-white/[0.06] text-[11px] text-[#9CA3AF]">
                    <span>{cCount} caracteres</span>
                    <span>•</span>
                    <span>{wCount} palavras</span>
                    <span>•</span>
                    <span>{eCount} exercícios</span>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* 2. Detalhes do Módulo Selecionado e Gerenciamento de Conteúdo */}
      {activeModule && (
        <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#EF4444]">
                  {activeModule.stage_id} / {activeModule.slug}
                </span>
                <span className="text-xs text-[#9CA3AF]">
                  {activeModule.is_available ? "Publicado" : "Rascunho"}
                </span>
              </div>
              <h3 className="text-xl font-bold text-white mt-1">
                {activeModule.title}
              </h3>
              <p className="text-xs text-[#9CA3AF] mt-0.5">
                {activeModule.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`/stage/${activeModule.stage_id}/module/${activeModule.id}`}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#EF4444]/15 hover:bg-[#EF4444] text-[#EF4444] hover:text-white border border-[#EF4444]/30 text-xs font-bold transition-all"
                title="Visualizar a jornada do módulo"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Visualizar módulo
                <ExternalLink className="w-3 h-3" />
              </a>

              <button
                className="admin-button"
                onClick={() => setContentTab("journey")}
              >
                Jornada
              </button>
              {/* Alternador de Conteúdo: Caracteres vs Palavras */}
              <div className="flex items-center gap-2 bg-white/[0.04] p-1 rounded-xl border border-white/[0.08]">
                <button
                  onClick={() => setContentTab("characters")}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    contentTab === "characters"
                      ? "bg-[#EF4444] text-white shadow-md"
                      : "text-[#9CA3AF] hover:text-white"
                  }`}
                >
                  <Languages className="w-3.5 h-3.5" />
                  Caracteres ({moduleCharacters.length})
                </button>
                <button
                  onClick={() => setContentTab("words")}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    contentTab === "words"
                      ? "bg-[#EF4444] text-white shadow-md"
                      : "text-[#9CA3AF] hover:text-white"
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Vocabulário ({moduleWords.length})
                </button>
              </div>
            </div>
          </div>

          {contentTab === "journey" && (
            <JourneyEditor
              key={activeModule.id}
              moduleId={activeModule.id}
              exercises={moduleExercises}
            />
          )}
          {/* Subaba 1: Caracteres */}
          {contentTab === "characters" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#9CA3AF] uppercase font-semibold tracking-wider">
                  Caracteres pertencentes a este módulo
                </span>
                <button
                  onClick={() => {
                    setCharForm({
                      japanese_character: "",
                      romaji: "",
                      pronunciation: "",
                      mnemonic: "",
                      stroke_count: 1,
                    });
                    setEditingCharacter(null);
                    setIsCreatingCharacter(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white border border-white/[0.1] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-[#EF4444]" />
                  Adicionar Caractere
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {moduleCharacters.map((char) => (
                  <div
                    key={char.id}
                    className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] hover:border-white/[0.15] transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <button
                          onClick={() => playAudio(char.japanese_character)}
                          className="w-12 h-12 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 flex items-center justify-center font-sans-jp text-2xl font-bold text-white hover:bg-[#EF4444] transition-all group"
                          title="Clique para ouvir"
                        >
                          <span className="group-hover:scale-110 transition-transform">
                            {char.japanese_character}
                          </span>
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setCharForm({
                                japanese_character: char.japanese_character,
                                romaji: char.romaji,
                                pronunciation: char.pronunciation,
                                mnemonic: char.mnemonic || "",
                                stroke_count: char.stroke_count || 1,
                              });
                              setEditingCharacter(char);
                              setIsCreatingCharacter(true);
                            }}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-[#9CA3AF] hover:text-white transition-colors"
                            title="Editar Caractere"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCharacter(char.id)}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-[#EF4444]/20 text-[#9CA3AF] hover:text-[#EF4444] transition-colors"
                            title="Excluir Caractere"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="flex items-center gap-2">
                          <span className="text-base font-bold text-white font-mono">
                            ({char.romaji})
                          </span>
                          <span className="text-[11px] text-[#9CA3AF]">
                            • {char.stroke_count || 1} traços
                          </span>
                        </div>
                        <p className="text-xs text-[#9CA3AF] mt-1.5 line-clamp-2 italic">
                          &quot;{char.mnemonic}&quot;
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-white/[0.05] flex items-center justify-between">
                      <span className="text-[10px] text-[#6B7280] font-mono">
                        ID: {char.id}
                      </span>
                      <button
                        onClick={() => playAudio(char.japanese_character)}
                        className="text-[11px] text-[#EF4444] flex items-center gap-1 hover:underline"
                      >
                        <Volume2 className="w-3 h-3" />
                        Testar Áudio
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Subaba 2: Vocabulário */}
          {contentTab === "words" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#9CA3AF] uppercase font-semibold tracking-wider">
                  Palavras & Vocabulário deste módulo
                </span>
                <button
                  onClick={() => {
                    setWordForm({
                      kana: "",
                      romaji: "",
                      meaning: "",
                      aliases: "",
                      kanji: "",
                      example: null,
                    });
                    setEditingWord(null);
                    setIsCreatingWord(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white border border-white/[0.1] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-[#EF4444]" />
                  Adicionar Palavra
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {moduleWords.map((word) => (
                  <div
                    key={word.id}
                    className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] hover:border-white/[0.15] transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <button
                          onClick={() => playAudio(word.kana)}
                          className="px-3 py-1.5 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/30 flex items-center gap-2 font-sans-jp text-lg font-bold text-white hover:bg-[#EF4444] transition-all group"
                          title="Clique para ouvir pronúncia"
                        >
                          <span>{word.kana}</span>
                          <Volume2 className="w-3.5 h-3.5 text-[#EF4444] group-hover:text-white" />
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setWordForm({
                                kana: word.kana,
                                romaji: word.romaji,
                                meaning: word.meaning,
                                aliases: (word.aliases || []).join(", "),
                                kanji: word.kanji || "",
                                example: word.example
                                  ? structuredClone(word.example)
                                  : null,
                              });
                              setEditingWord(word);
                              setIsCreatingWord(true);
                            }}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-[#9CA3AF] hover:text-white transition-colors"
                            title="Editar Palavra"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteWord(word.id)}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-[#EF4444]/20 text-[#9CA3AF] hover:text-[#EF4444] transition-colors"
                            title="Excluir Palavra"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="text-xs text-[#9CA3AF] font-mono">
                          ({word.romaji})
                        </div>
                        <div className="text-sm font-semibold text-white mt-0.5">
                          {word.meaning}
                        </div>
                        {word.aliases && word.aliases.length > 0 && (
                          <p className="text-[11px] text-[#6B7280] mt-1">
                            Sinônimos: {word.aliases.join(", ")}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {errorMessage && !isCreatingModule && (
        <p role="alert" className="text-sm text-red-300">
          {errorMessage}
        </p>
      )}
      {/* Modal Criar / Editar Módulo */}
      {isCreatingModule && (
        <AdminDialog title="Módulo" onClose={() => !actionLoading && setIsCreatingModule(false)}>
          <button
            aria-label="Fechar"
            onClick={() => !actionLoading && setIsCreatingModule(false)}
            className="absolute top-5 right-5 w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] flex items-center justify-center text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>

          <h3 className="text-lg font-bold text-white mb-1">
            {editingModule ? "Editar Módulo" : "Novo Módulo de Aprendizagem"}
          </h3>
          <p className="text-xs text-[#9CA3AF] mb-5">
            Novos módulos começam como rascunho, com uma jornada inicial. Adicione
            caracteres e palavras antes de publicar.
          </p>

          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 text-xs text-[#EF4444] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSaveModule} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                Etapa / Fase
              </label>
              <select
                disabled={Boolean(editingModule)}
                value={moduleForm.stage_id}
                onChange={(e) =>
                  setModuleForm({ ...moduleForm, stage_id: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
              >
                {stages.map((stage) => (
                  <option
                    key={stage.id}
                    value={stage.id}
                    className="bg-[#121218]"
                  >
                    {stage.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Título do Módulo
                </label>
                <input
                  type="text"
                  required
                  value={moduleForm.title}
                  onChange={(e) =>
                    setModuleForm({ ...moduleForm, title: e.target.value })
                  }
                  placeholder="Ex: Vogais, Família Ka..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Slug URL
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingModule)}
                  value={moduleForm.slug}
                  onChange={(e) =>
                    setModuleForm({ ...moduleForm, slug: e.target.value })
                  }
                  placeholder="Ex: vogais, familia-ka"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                Descrição
              </label>
              <textarea
                rows={2}
                value={moduleForm.description}
                onChange={(e) =>
                  setModuleForm({ ...moduleForm, description: e.target.value })
                }
                placeholder="Instruções pedagógicas e introdução do módulo..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Ordem na Trilha
                </label>
                <input
                  type="number"
                  min={1}
                  value={moduleForm.order_index}
                  onChange={(e) =>
                    setModuleForm({
                      ...moduleForm,
                      order_index: Number(e.target.value),
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
                />
              </div>
              <div>
                {editingModule ? (
                  <>
                    <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                      Status
                    </label>
                    <label className="flex items-center gap-2 mt-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={moduleForm.is_available}
                        onChange={(e) =>
                          setModuleForm({
                            ...moduleForm,
                            is_available: e.target.checked,
                          })
                        }
                        className="rounded accent-[#EF4444]"
                      />
                      <span className="text-xs text-white font-medium">
                        Módulo Visível aos Alunos
                      </span>
                    </label>
                  </>
                ) : (
                  <p className="text-xs text-[#aaa]">
                    Novos módulos são criados como rascunho.
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => !actionLoading && setIsCreatingModule(false)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-white transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={actionLoading}
                className="px-5 py-2 rounded-xl bg-[#EF4444] hover:bg-[#D9383A] text-xs font-semibold text-white shadow-lg shadow-[#EF4444]/20 transition-all"
              >
                {actionLoading ? "Salvando..." : "Salvar Módulo"}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}

      {/* Modal Criar / Editar Caractere */}
      {isCreatingCharacter && (
        <AdminDialog
          title="Caractere"
          onClose={() => !actionLoading && setIsCreatingCharacter(false)}
        >
          <button
            aria-label="Fechar"
            onClick={() => !actionLoading && setIsCreatingCharacter(false)}
            className="absolute top-5 right-5 w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] flex items-center justify-center text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>

          <h3 className="text-lg font-bold text-white mb-1">
            {editingCharacter ? "Editar Caractere" : "Novo Caractere"}
          </h3>
          <p className="text-xs text-[#9CA3AF] mb-5">
            Módulo: {activeModule?.title}
          </p>

          <form onSubmit={handleSaveCharacter} className="space-y-4">
            {errorMessage && (
              <p role="alert" className="text-sm text-red-300">
                {errorMessage}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Caractere Japonês
                </label>
                <input
                  type="text"
                  required
                  maxLength={2}
                  value={charForm.japanese_character}
                  onChange={(e) =>
                    setCharForm({
                      ...charForm,
                      japanese_character: e.target.value,
                    })
                  }
                  placeholder="Ex: あ"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] font-sans-jp text-lg text-white focus:outline-none focus:border-[#EF4444]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Romaji
                </label>
                <input
                  type="text"
                  required
                  value={charForm.romaji}
                  onChange={(e) =>
                    setCharForm({
                      ...charForm,
                      romaji: e.target.value.toLowerCase(),
                    })
                  }
                  placeholder="Ex: a"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs font-mono text-white focus:outline-none focus:border-[#EF4444]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                Guia de Pronúncia
              </label>
              <input
                type="text"
                value={charForm.pronunciation}
                onChange={(e) =>
                  setCharForm({ ...charForm, pronunciation: e.target.value })
                }
                placeholder="Ex: Pronúncia aberta como o 'a' em 'casa'."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                Mnemônica Visual
              </label>
              <textarea
                rows={2}
                value={charForm.mnemonic}
                onChange={(e) =>
                  setCharForm({ ...charForm, mnemonic: e.target.value })
                }
                placeholder="Como o caractere se parece para facilitar a memorização..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                Número de Traços
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={charForm.stroke_count}
                onChange={(e) =>
                  setCharForm({
                    ...charForm,
                    stroke_count: Number(e.target.value),
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => !actionLoading && setIsCreatingCharacter(false)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-white transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={actionLoading}
                className="px-5 py-2 rounded-xl bg-[#EF4444] hover:bg-[#D9383A] text-xs font-semibold text-white shadow-lg shadow-[#EF4444]/20 transition-all"
              >
                {actionLoading ? "Salvando..." : "Salvar Caractere"}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}

      {/* Modal Criar / Editar Palavra */}
      {isCreatingWord && (
        <AdminDialog title="Palavra" onClose={() => !actionLoading && setIsCreatingWord(false)}>
          <button
            aria-label="Fechar"
            onClick={() => !actionLoading && setIsCreatingWord(false)}
            className="absolute top-5 right-5 w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] flex items-center justify-center text-[#9CA3AF] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>

          <h3 className="text-lg font-bold text-white mb-1">
            {editingWord ? "Editar Palavra" : "Nova Palavra"}
          </h3>
          <p className="text-xs text-[#9CA3AF] mb-5">
            Módulo: {activeModule?.title}
          </p>

          <form onSubmit={handleSaveWord} noValidate className="space-y-4">
            {errorMessage && (
              <p role="alert" className="text-sm text-red-300">
                {errorMessage}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Palavra em Kana
                </label>
                <input
                  type="text"
                  required
                  value={wordForm.kana}
                  onChange={(e) =>
                    setWordForm({ ...wordForm, kana: e.target.value })
                  }
                  placeholder="Ex: あい"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] font-sans-jp text-base text-white focus:outline-none focus:border-[#EF4444]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                  Romaji
                </label>
                <input
                  type="text"
                  required
                  value={wordForm.romaji}
                  onChange={(e) =>
                    setWordForm({
                      ...wordForm,
                      romaji: e.target.value.toLowerCase(),
                    })
                  }
                  placeholder="Ex: ai"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs font-mono text-white focus:outline-none focus:border-[#EF4444]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                Significado Principal
              </label>
              <input
                type="text"
                required
                value={wordForm.meaning}
                onChange={(e) =>
                  setWordForm({ ...wordForm, meaning: e.target.value })
                }
                placeholder="Ex: amor"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">
                Sinônimos / Aliases (separados por vírgula)
              </label>
              <input
                type="text"
                value={wordForm.aliases}
                onChange={(e) =>
                  setWordForm({ ...wordForm, aliases: e.target.value })
                }
                placeholder="Ex: o amor, amar"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white focus:outline-none focus:border-[#EF4444]"
              />
            </div>

            <details
              open={exampleOpen}
              onToggle={(e) => setExampleOpen(e.currentTarget.open)}
              className="rounded-xl border border-white/10 p-3"
            >
              <summary className="cursor-pointer text-sm">
                Dados do cartão (opcional)
              </summary>
              <div className="mt-3 space-y-3">
                <label className="block text-xs text-[#aaa]">
                  Kanji
                  <input
                    className="admin-input mt-1"
                    value={wordForm.kanji}
                    onChange={(e) =>
                      setWordForm({ ...wordForm, kanji: e.target.value })
                    }
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={!!wordForm.example}
                    onChange={(e) =>
                      setWordForm({
                        ...wordForm,
                        example: e.target.checked
                          ? {
                              japanese: "",
                              romaji: "",
                              translation: "",
                              tip: "",
                              vocabulary: [{ text: "", meaning: "" }],
                            }
                          : null,
                      })
                    }
                  />{" "}
                  Incluir frase de exemplo
                </label>
                {wordForm.example && (
                  <>
                    {(
                      ["japanese", "romaji", "translation", "tip"] as const
                    ).map((key) => (
                      <label key={key} className="block text-xs text-[#aaa]">
                        {
                          {
                            japanese: "Frase em japonês",
                            romaji: "Romaji da frase",
                            translation: "Tradução da frase",
                            tip: "Dica",
                          }[key]
                        }
                        <textarea
                          rows={2}
                          maxLength={1000}
                          className="admin-input mt-1"
                          value={wordForm.example?.[key] ?? ""}
                          onChange={(e) =>
                            setWordForm({
                              ...wordForm,
                              example: {
                                ...wordForm.example!,
                                [key]: e.target.value,
                              },
                            })
                          }
                        />
                      </label>
                    ))}
                    <p className="text-sm">Vocabulário da frase</p>
                    {wordForm.example.vocabulary.map((entry, index) => (
                      <div
                        key={index}
                        className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2"
                      >
                        <input
                          aria-label={`Vocabulário ${index + 1}`}
                          className="admin-input"
                          value={entry.text}
                          onChange={(e) =>
                            setWordForm({
                              ...wordForm,
                              example: {
                                ...wordForm.example!,
                                vocabulary: wordForm.example!.vocabulary.map(
                                  (v, i) =>
                                    i === index
                                      ? { ...v, text: e.target.value }
                                      : v,
                                ),
                              },
                            })
                          }
                        />
                        <input
                          aria-label={`Significado ${index + 1}`}
                          className="admin-input"
                          value={entry.meaning}
                          onChange={(e) =>
                            setWordForm({
                              ...wordForm,
                              example: {
                                ...wordForm.example!,
                                vocabulary: wordForm.example!.vocabulary.map(
                                  (v, i) =>
                                    i === index
                                      ? { ...v, meaning: e.target.value }
                                      : v,
                                ),
                              },
                            })
                          }
                        />
                        <button
                          type="button"
                          className="admin-button"
                          onClick={() =>
                            setWordForm({
                              ...wordForm,
                              example: {
                                ...wordForm.example!,
                                vocabulary: wordForm.example!.vocabulary.filter(
                                  (_, i) => i !== index,
                                ),
                              },
                            })
                          }
                        >
                          Remover
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="admin-button"
                      disabled={wordForm.example.vocabulary.length >= 30}
                      onClick={() =>
                        setWordForm({
                          ...wordForm,
                          example: {
                            ...wordForm.example!,
                            vocabulary: [
                              ...wordForm.example!.vocabulary,
                              { text: "", meaning: "" },
                            ],
                          },
                        })
                      }
                    >
                      Adicionar vocabulário
                    </button>
                  </>
                )}
              </div>
            </details>
            <div className="flex justify-end gap-2.5 pt-4 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => !actionLoading && setIsCreatingWord(false)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-white transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={actionLoading}
                className="px-5 py-2 rounded-xl bg-[#EF4444] hover:bg-[#D9383A] text-xs font-semibold text-white shadow-lg shadow-[#EF4444]/20 transition-all"
              >
                {actionLoading ? "Salvando..." : "Salvar Palavra"}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}
    </div>
  );
}

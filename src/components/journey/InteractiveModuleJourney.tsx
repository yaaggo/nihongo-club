'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  Lock,
  Plus,
  Sparkles,
  X,
  Volume2,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import type { Module, Stage, Character, SessionUser } from '@/types';
import { JourneyStep, StepState, computeStepStates, exerciseIdForStep } from '@/lib/journey/steps';
import { MODULE_TEMPLATES, ModuleTemplate } from '@/lib/journey/templates';
import { JourneyMap, JourneyNode } from './JourneyMap';
import { StudentDrawingsView } from '../admin/StudentDrawingsView';
import { TemplateVisualPreview } from './TemplateVisualPreview';
import { AdminPenButton } from '../admin/AdminPenButton';

interface InteractiveModuleJourneyProps {
  user: SessionUser;
  isAdmin: boolean;
  stage: Stage;
  moduleItem: Module;
  characters: Character[];
  initialSteps: JourneyStep[];
  initialBonusCoords?: [number, number];
  initialModuleUpdates?: {
    title?: string;
    description?: string;
    estimatedMinutes?: number;
    icon?: string;
  };
  doneStepKeys: string[];
  bestTime: string;
}

export function InteractiveModuleJourney({
  user,
  isAdmin,
  stage,
  moduleItem,
  characters,
  initialSteps,
  initialBonusCoords = [1318, 205],
  initialModuleUpdates,
  doneStepKeys,
  bestTime,
}: InteractiveModuleJourneyProps) {
  const router = useRouter();

  // State da Trilha (Nodos dinâmicos)
  const [steps, setSteps] = useState<JourneyStep[]>(initialSteps);
  const [bonusCoords, setBonusCoords] = useState<[number, number]>(initialBonusCoords);
  const [isEditMode, setIsEditMode] = useState(false);
  const [simulateStudentView, setSimulateStudentView] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saving, setSaving] = useState(false);
  const [godModeLoading, setGodModeLoading] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  // Modals & Drawers
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [previewTemplateKey, setPreviewTemplateKey] = useState<string>('standard');
  const [showDrawingsDrawer, setShowDrawingsDrawer] = useState(false);
  const [editingNodeIndex, setEditingNodeIndex] = useState<number | null>(null);
  const [insertAfterIndex, setInsertAfterIndex] = useState<number | null>(null);

  // Form de edição do Card Lateral (Totalmente editável com dados persistidos do Supabase)
  const [moduleForm, setModuleForm] = useState({
    stageNumber: stage.order_index,
    stageTitle: stage.title.split('—')[1]?.trim() || stage.title,
    moduleNumber: moduleItem.order_index,
    moduleTitle:
      initialModuleUpdates?.title ||
      moduleItem.title.replace(/^Módulo \d+:\s*/, '').replace(/\s*\(.*\)$/, ''),
    description: initialModuleUpdates?.description || moduleItem.description,
    estimatedMinutes: initialModuleUpdates?.estimatedMinutes || 20,
  });

  const [iconCharacter, setIconCharacter] = useState(
    initialModuleUpdates?.icon || characters[0]?.japanese_character || 'あ'
  );
  const [isEditingIcon, setIsEditingIcon] = useState(false);
  const [customIconInput, setCustomIconInput] = useState('');

  // Caracteres do módulo editáveis inline
  const [moduleChars, setModuleChars] = useState<Array<{ id: string; japanese_character: string }>>(
    characters.map((c) => ({ id: c.id, japanese_character: c.japanese_character }))
  );
  const [newCharInput, setNewCharInput] = useState('');

  // Form de edição do Nodo
  const [nodeForm, setNodeForm] = useState({
    title: '',
    description: '',
    key: '',
    exerciseId: '',
    questionCount: 8,
  });

  // Movimento de nodo da trilha
  function handleNodeMove(index: number, newCoords: [number, number]) {
    setSteps((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], coords: newCoords };
      return next;
    });
    setHasUnsavedChanges(true);
  }

  // Gera o href de cada step
  function getStepHref(step: JourneyStep) {
    if (step.key === 'writing' || step.key === 'writing_free') {
      return `/stage/${stage.slug}/module/${moduleItem.id}/write`;
    }
    if (step.key === 'words') {
      return `/stage/${stage.slug}/module/${moduleItem.id}/words`;
    }
    if (step.exerciseId) {
      return `/stage/${stage.slug}/exercise/${step.exerciseId}`;
    }
    return `/stage/${stage.slug}/learn/${moduleItem.id}`;
  }

  // Calcula estados dos nós (com suporte ao simulador de visão de aluno)
  const effectiveIsAdmin = isAdmin && !simulateStudentView;
  const stepStates = computeStepStates(new Set(doneStepKeys), effectiveIsAdmin, steps);
  const nodes: JourneyNode[] = steps.map((s, idx) => ({
    ...s,
    state: stepStates[s.key] || 'locked',
    href: getStepHref(s),
  }));

  const completedCount = steps.filter((s) => stepStates[s.key] === 'completed').length;

  // Abertura do Modal de Edição de Nodo
  function handleOpenEditNode(index: number) {
    const step = steps[index];
    if (!step) return;
    setEditingNodeIndex(index);
    setNodeForm({
      title: step.title,
      description: step.description,
      key: step.key,
      exerciseId: step.exerciseId || '',
      questionCount: step.questionCount || 8,
    });
  }

  // Salva alterações do nodo
  function handleSaveNodeEdit() {
    if (editingNodeIndex === null) return;
    setSteps((prev) => {
      const next = [...prev];
      next[editingNodeIndex] = {
        ...next[editingNodeIndex],
        title: nodeForm.title,
        description: nodeForm.description,
        key: nodeForm.key,
        exerciseId: nodeForm.exerciseId || undefined,
        questionCount: nodeForm.questionCount,
      };
      return next;
    });
    setEditingNodeIndex(null);
    setHasUnsavedChanges(true);
  }

  // Excluir nodo da montanha
  function handleDeleteNode(index: number) {
    if (steps.length <= 2) {
      alert('A trilha precisa conter no mínimo 2 etapas.');
      return;
    }
    if (!confirm(`Deseja excluir a etapa "${steps[index].title}"?`)) return;

    setSteps((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next.map((s, i) => ({ ...s, number: i + 1 }));
    });
    setHasUnsavedChanges(true);
  }

  // Inserir nodo novo
  function handleInsertNode(templateKey: 'questions' | 'writing' | 'romaji' | 'words' | 'custom') {
    if (insertAfterIndex === null) return;

    const newKey = `step_${Date.now()}`;
    let newStep: JourneyStep;

    switch (templateKey) {
      case 'questions':
        newStep = {
          key: newKey,
          number: 0,
          title: 'Exercício de Fixação',
          description: 'Perguntas interativas de múltipla escolha.',
          exerciseId: 'ex-hiragana-vowels-char-to-romaji',
          exerciseType: 'char_to_romaji',
          questionCount: 8,
        };
        break;
      case 'writing':
        newStep = {
          key: 'writing',
          number: 0,
          title: 'Prática de Escrita',
          description: 'Treine a caligrafia dos caracteres.',
        };
        break;
      case 'romaji':
        newStep = {
          key: newKey,
          number: 0,
          title: 'Romaji para Hiragana',
          description: 'Reconhecimento reverso dos sons.',
          exerciseId: 'ex-hiragana-vowels-romaji-to-char',
          exerciseType: 'romaji_to_char',
          questionCount: 8,
        };
        break;
      case 'words':
        newStep = {
          key: 'words',
          number: 0,
          title: 'Vocabulário e Palavras',
          description: 'Aplicação prática em palavras reais.',
          exerciseId: 'ex-hiragana-vowels-words',
          exerciseType: 'word',
          questionCount: 10,
        };
        break;
      default:
        newStep = {
          key: newKey,
          number: 0,
          title: 'Nova Etapa',
          description: 'Etapa personalizada criada pelo administrador.',
          exerciseId: 'ex-hiragana-vowels-mixed',
          exerciseType: 'mixed',
          questionCount: 8,
        };
    }

    setSteps((prev) => {
      const next = [...prev];
      next.splice(insertAfterIndex + 1, 0, newStep);
      return next.map((s, idx) => ({ ...s, number: idx + 1 }));
    });

    setInsertAfterIndex(null);
    setHasUnsavedChanges(true);
  }

  // Aplicar Template Arquitetural
  function handleApplyTemplate(template: ModuleTemplate) {
    if (!confirm(`Aplicar o template "${template.title}"? As etapas atuais serão reconfiguradas.`)) return;

    const newSteps = template.steps.map((s, idx) => ({ ...s, number: idx + 1 }));
    setSteps(newSteps);
    setShowTemplatesModal(false);
    setHasUnsavedChanges(true);
  }

  // God Mode: Executa ação rápida
  async function triggerGodMode(action: 'unlock-all-module' | 'reset-progress') {
    setGodModeLoading(true);
    try {
      const res = await fetch(`/api/admin/god-mode`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          moduleId: moduleItem.id,
          stageSlug: stage.slug,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao executar God Mode');

      setSaveToast(json.message || 'Sucesso!');
      setTimeout(() => setSaveToast(null), 3500);
      router.refresh();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Falha ao executar ação de admin');
    } finally {
      setGodModeLoading(false);
    }
  }

  // Salvar todas as alterações da tela (Trilha + Configurações do Módulo + Card Lateral)
  async function handleSaveAllChanges() {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/module-journey/${moduleItem.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          steps,
          bonusCoords,
          moduleUpdates: {
            title: moduleForm.moduleTitle,
            description: moduleForm.description,
            estimatedMinutes: moduleForm.estimatedMinutes,
            icon: iconCharacter,
          },
        }),
      });

      if (!res.ok) throw new Error('Falha ao salvar alterações');

      setHasUnsavedChanges(false);
      setSaveToast('Trilha e configurações do módulo salvas com sucesso!');
      setTimeout(() => setSaveToast(null), 3000);
      router.refresh();
    } catch {
      alert('Erro ao persistir as alterações da trilha');
    } finally {
      setSaving(false);
    }
  }

  // Adicionar caractere no card lateral
  function handleAddModuleChar() {
    const trimmed = newCharInput.trim();
    if (!trimmed) return;
    setModuleChars((prev) => [
      ...prev,
      { id: `char-custom-${Date.now()}`, japanese_character: trimmed },
    ]);
    setNewCharInput('');
    setHasUnsavedChanges(true);
  }

  // Remover caractere no card lateral
  function handleRemoveModuleChar(idx: number) {
    if (moduleChars.length <= 1) {
      alert('O módulo deve ter pelo menos 1 caractere.');
      return;
    }
    setModuleChars((prev) => prev.filter((_, i) => i !== idx));
    setHasUnsavedChanges(true);
  }

  return (
    <div className="relative flex-1 min-h-0 w-full overflow-hidden text-[#f2f0ee] font-sans flex flex-col">
      {/* 1. Botão Flutuante de Caneta (Admin God Mode) */}
      {isAdmin && (
        <div className="flex items-center gap-2">
          {isEditMode && (
            <div className="fixed top-24 right-20 sm:top-24 sm:right-24 lg:top-28 lg:right-28 z-40 flex items-center gap-1.5 p-1 rounded-2xl bg-[rgba(16,16,22,0.95)] backdrop-blur-xl border border-white/10 shadow-xl">
              <button
                type="button"
                onClick={() => setShowTemplatesModal(true)}
                className="px-2.5 py-1 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white transition-colors"
                title="Templates arquiteturais de módulo"
              >
                📐 Templates
              </button>
              <button
                type="button"
                onClick={() => setShowDrawingsDrawer(true)}
                className="px-2.5 py-1 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white transition-colors"
                title="Ver desenhos e caligrafia dos alunos"
              >
                🖌️ Caligrafia
              </button>
              <button
                type="button"
                onClick={() => triggerGodMode('unlock-all-module')}
                disabled={godModeLoading}
                className="px-2.5 py-1 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 text-xs font-bold transition-colors"
                title="Desbloquear 100% de todas as etapas"
              >
                ⚡ 100%
              </button>
            </div>
          )}

          <AdminPenButton
            isEditMode={isEditMode}
            onToggleEditMode={() => setIsEditMode(!isEditMode)}
            simulateStudentView={simulateStudentView}
            onToggleStudentView={() => setSimulateStudentView(!simulateStudentView)}
            hasUnsavedChanges={hasUnsavedChanges}
            onSave={handleSaveAllChanges}
            isSaving={saving}
            saveToast={saveToast}
            modeLabel="Modo Edição Ativa"
          />
        </div>
      )}

      {/* 2. Conteúdo Principal - Layout Fixo Sem Rolagem Vertical (h-full overflow-hidden) */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-8 pt-1 pb-3 grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 lg:gap-10 items-start overflow-hidden">
        
        {/* Cartão do Módulo (Lateral Esquerda) - Posicionado Mais Abaixo (lg:mt-8 xl:mt-12) e Totalmente Editável */}
        <aside className="w-full relative z-20 pointer-events-auto lg:mt-8 xl:mt-12 rounded-[24px] border border-white/[0.08] bg-gradient-to-b from-[rgba(14,13,15,.92)] to-[rgba(8,8,10,.96)] backdrop-blur-[24px] shadow-[0_20px_60px_rgba(0,0,0,.65),inset_0_1px_0_rgba(255,255,255,.07)] p-5 animate-up max-h-[calc(100vh-140px)] overflow-y-auto custom-scrollbar">
          
          {/* Header do Card Lateral */}
          <div className="flex items-center justify-between">
            <Link
              href={`/stage/${stage.slug}`}
              className="flex items-center gap-1.5 text-[13px] text-[#c4bfbd] hover:text-white transition-colors group select-none"
            >
              <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" strokeWidth={2.2} />
              <span>Voltar aos módulos</span>
            </Link>

            {isEditMode && (
              <span className="px-2 py-0.5 rounded-full bg-[#EF4444]/20 border border-[#EF4444]/40 text-[#ff8a8e] text-[10px] font-bold uppercase tracking-wider animate-pulse select-none">
                ✏️ Card Editável
              </span>
            )}
          </div>

          {/* Etapa e Subtítulo */}
          <div className="mt-5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[13px] flex-wrap">
              {isEditMode ? (
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 bg-[#6b1d21] rounded text-xs font-semibold text-white flex items-center gap-1">
                    Etapa
                    <input
                      type="number"
                      value={moduleForm.stageNumber}
                      onChange={(e) => {
                        setModuleForm((p) => ({ ...p, stageNumber: Number(e.target.value) || 1 }));
                        setHasUnsavedChanges(true);
                      }}
                      className="w-7 bg-transparent border-b border-white text-white font-bold text-center outline-none"
                    />
                  </span>
                  <input
                    type="text"
                    value={moduleForm.stageTitle}
                    onChange={(e) => {
                      setModuleForm((p) => ({ ...p, stageTitle: e.target.value }));
                      setHasUnsavedChanges(true);
                    }}
                    placeholder="Nome da etapa..."
                    className="bg-white/10 border border-white/20 rounded-md px-2 py-0.5 text-xs text-white outline-none focus:border-[#EF4444]"
                  />
                </div>
              ) : (
                <>
                  <span className="px-[7px] py-[3px] bg-[#6b1d21] rounded font-medium text-xs">
                    Etapa {moduleForm.stageNumber}
                  </span>
                  <span className="text-[#b5b0ae] text-xs font-medium">{moduleForm.stageTitle}</span>
                </>
              )}
            </div>
          </div>

          {/* Ícone Hiragana + Título e Subtítulo do Módulo */}
          <div className="mt-5 flex items-start gap-4">
            {/* Ícone Hiragana Emblemático com Edição Ativa */}
            <div className="relative shrink-0">
              <div
                onClick={() => isEditMode && setIsEditingIcon(!isEditingIcon)}
                className={`w-[76px] h-[76px] rounded-2xl bg-gradient-to-br from-[#4a2226] to-[#242126] shadow-[inset_0_1px_0_rgba(255,255,255,.1),0_0_30px_rgba(200,40,45,.35)] flex items-center justify-center text-[44px] font-serif-jp relative transition-all select-none ${
                  isEditMode ? 'cursor-pointer hover:ring-2 hover:ring-[#EF4444] hover:scale-105' : ''
                }`}
                title={isEditMode ? 'Clique para alterar o caractere ícone deste módulo' : undefined}
              >
                {iconCharacter}
                {isEditMode && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#EF4444] text-white flex items-center justify-center text-[10px] font-sans shadow-md">
                    ✎
                  </span>
                )}
              </div>

              {/* Popover Interativo de Troca do Ícone */}
              {isEditMode && isEditingIcon && (
                <div className="absolute top-20 left-0 z-50 p-3 rounded-2xl bg-[#141318] border-2 border-[#EF4444] shadow-2xl animate-in zoom-in-95 w-64">
                  <span className="text-[11px] font-semibold text-[#9CA3AF] block mb-1.5">
                    Digite ou escolha o caractere ícone:
                  </span>
                  <div className="flex items-center gap-2 mb-2">
                    <input
                      type="text"
                      maxLength={2}
                      value={customIconInput}
                      onChange={(e) => setCustomIconInput(e.target.value)}
                      placeholder="Ex: あ"
                      className="flex-1 bg-white/10 border border-white/20 rounded-lg px-2 py-1 text-sm text-white font-serif-jp text-center outline-none focus:border-[#EF4444]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (customIconInput.trim()) {
                          setIconCharacter(customIconInput.trim());
                          setIsEditingIcon(false);
                          setHasUnsavedChanges(true);
                          setCustomIconInput('');
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#EF4444] text-white text-xs font-bold hover:bg-[#DC2626] transition-colors"
                    >
                      Aplicar
                    </button>
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    {moduleChars.map((char) => (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => {
                          setIconCharacter(char.japanese_character);
                          setIsEditingIcon(false);
                          setHasUnsavedChanges(true);
                        }}
                        className="w-8 h-8 rounded-lg bg-white/10 hover:bg-[#EF4444] hover:text-white text-base font-serif-jp flex items-center justify-center transition-colors"
                      >
                        {char.japanese_character}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Título e Subtítulo do Módulo */}
            <div className="min-w-0 flex-1">
              {isEditMode ? (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={moduleForm.moduleTitle}
                    onChange={(e) => {
                      setModuleForm((p) => ({ ...p, moduleTitle: e.target.value }));
                      setHasUnsavedChanges(true);
                    }}
                    placeholder="Título do módulo (ex: Vogais)"
                    className="w-full bg-white/10 border-2 border-[#EF4444] rounded-xl px-2.5 py-1 text-lg font-bold text-white outline-none focus:ring-1 focus:ring-[#EF4444]"
                  />
                  <div className="flex items-center gap-1.5 text-xs text-[#b5b0ae]">
                    <span>Módulo</span>
                    <input
                      type="number"
                      value={moduleForm.moduleNumber}
                      onChange={(e) => {
                        setModuleForm((p) => ({ ...p, moduleNumber: Number(e.target.value) || 1 }));
                        setHasUnsavedChanges(true);
                      }}
                      className="w-8 bg-white/10 border border-white/20 rounded px-1 text-center font-bold text-white outline-none"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <h1 className="text-[26px] font-bold leading-tight truncate text-white">{moduleForm.moduleTitle}</h1>
                  <p className="text-[14px] text-[#b5b0ae] mt-1 font-medium">Módulo {moduleForm.moduleNumber}</p>
                </>
              )}
            </div>
          </div>

          {/* Descrição Totalmente Editável */}
          <div className="mt-5">
            {isEditMode ? (
              <div>
                <label className="text-[11px] font-semibold text-[#EF4444] block mb-1">Descrição do Módulo:</label>
                <textarea
                  value={moduleForm.description}
                  onChange={(e) => {
                    setModuleForm((p) => ({ ...p, description: e.target.value }));
                    setHasUnsavedChanges(true);
                  }}
                  rows={3}
                  placeholder="Descrição do módulo..."
                  className="w-full bg-white/10 border-2 border-[#EF4444] rounded-xl p-2.5 text-[13px] text-white outline-none focus:ring-1 focus:ring-[#EF4444] resize-none transition-colors"
                />
              </div>
            ) : (
              <p className="text-[14px] leading-[22px] text-[#d0cbc9]">
                {moduleForm.description || `Aprenda os caracteres deste módulo e pratique em ${steps.length} etapas.`}
              </p>
            )}
          </div>

          {/* Lista de Caracteres do Módulo (Com Adicionar / Remover no Modo Edição) */}
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#b5b0ae]">Caracteres:</span>
              {isEditMode && (
                <span className="text-[11px] text-[#EF4444]">Clique em ✕ para remover</span>
              )}
            </div>

            <div className="flex gap-2 flex-wrap items-center">
              {moduleChars.map((c, idx) => (
                <div
                  key={c.id || idx}
                  className="relative group w-10 h-10 rounded-[10px] bg-white/[0.08] border border-white/[0.12] flex items-center justify-center text-lg font-serif-jp text-white shadow-sm"
                >
                  {isEditMode ? (
                    <input
                      type="text"
                      maxLength={2}
                      value={c.japanese_character}
                      onChange={(e) => {
                        const val = e.target.value;
                        setModuleChars((prev) => {
                          const next = [...prev];
                          next[idx] = { ...next[idx], japanese_character: val };
                          return next;
                        });
                        setHasUnsavedChanges(true);
                      }}
                      className="w-full h-full bg-transparent text-center font-serif-jp text-lg text-white outline-none"
                    />
                  ) : (
                    c.japanese_character
                  )}

                  {isEditMode && (
                    <button
                      type="button"
                      onClick={() => handleRemoveModuleChar(idx)}
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] font-bold hover:scale-110 transition-transform shadow-md"
                      title="Remover caractere"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}

              {isEditMode && (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    maxLength={2}
                    value={newCharInput}
                    onChange={(e) => setNewCharInput(e.target.value)}
                    placeholder="+"
                    className="w-9 h-9 rounded-[10px] bg-white/5 border border-dashed border-[#EF4444] text-center font-serif-jp text-white outline-none text-sm placeholder-[#EF4444]"
                  />
                  <button
                    type="button"
                    onClick={handleAddModuleChar}
                    className="h-9 px-2.5 rounded-[10px] bg-[#EF4444]/20 hover:bg-[#EF4444] border border-[#EF4444] text-xs font-bold text-[#EF4444] hover:text-white transition-colors"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="h-px bg-white/[0.08] my-5" />

          {/* Estatísticas e Informações do Card */}
          <dl className="space-y-3.5 text-[14px] text-[#c4bfbd]">
            <div className="flex justify-between items-center">
              <dt>Etapas concluídas</dt>
              <dd className="font-bold text-white">
                {completedCount} / {steps.length}
              </dd>
            </div>
            <div className="flex justify-between items-center">
              <dt>Tempo estimado</dt>
              <dd className="font-bold text-white">
                {isEditMode ? (
                  <span className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="1"
                      max="180"
                      value={moduleForm.estimatedMinutes}
                      onChange={(e) => {
                        setModuleForm((p) => ({ ...p, estimatedMinutes: Number(e.target.value) || 20 }));
                        setHasUnsavedChanges(true);
                      }}
                      className="w-14 bg-white/10 border border-[#EF4444] rounded px-1.5 py-0.5 text-white font-bold text-center outline-none"
                    />
                    <span>min</span>
                  </span>
                ) : (
                  `${moduleForm.estimatedMinutes} min`
                )}
              </dd>
            </div>
            <div className="flex justify-between items-center">
              <dt>Melhor tempo</dt>
              <dd className="font-bold text-white">{bestTime}</dd>
            </div>
          </dl>
        </aside>

        {/* Área da Montanha: "Seu caminho" com Destaque Visual Reforçado e Mapa */}
        <section className="min-w-0 flex flex-col h-full overflow-hidden relative z-10 pointer-events-none">
          {/* Cabeçalho "Seu caminho" */}
          <div className="shrink-0 pt-2 pb-2 pointer-events-auto">
            <h2 className="text-[32px] sm:text-[36px] font-semibold text-white tracking-tight animate-up select-none">
              Seu caminho
            </h2>
            <p className="mt-2 text-[16px] sm:text-[18px] text-[#c4bfbd] animate-up select-none">
              {isEditMode
                ? 'Modo Editor Ativo: Clique nos botões nos nodos para configurar ou remover, ou nos botões "+" na trilha para inserir novos exercícios.'
                : 'Complete cada etapa em ordem para desbloquear a próxima.'}
            </p>
          </div>

          {/* Área do Mapa e Nós */}
          <div className="flex-1 min-h-0 relative pointer-events-auto">
            <JourneyMap
              nodes={nodes}
              bonus={{
                href: `/stage/${stage.slug}/challenge/${moduleItem.slug === 'vogais' ? 'challenge-vogais-tempo' : `challenge-${moduleItem.slug}-tempo`}`,
                unlocked: stepStates.summit === 'completed',
                coords: bonusCoords,
              }}
              isEditMode={isEditMode}
              onDeleteNode={handleDeleteNode}
              onEditNode={handleOpenEditNode}
              onAddNodeBetween={(i) => setInsertAfterIndex(i)}
              onNodeMove={handleNodeMove}
              onBonusMove={(newCoords) => {
                setBonusCoords(newCoords);
                setHasUnsavedChanges(true);
              }}
            />
          </div>

          {/* Legenda */}
          {!isEditMode && (
            <div className="hidden lg:flex fixed right-[6%] bottom-[4%] z-10 items-center gap-2.5 text-[13px] text-[#b5b0ae] bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/5 select-none">
              <Lock className="w-[18px] h-[18px] text-[#8e898a]" strokeWidth={1.6} />
              Bloqueado
            </div>
          )}
        </section>
      </main>

      {/* MODAL 1: Templates de Módulo com Prévia Visual Realista da Tela */}
      {showTemplatesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0f0e13] border border-white/[0.12] rounded-3xl w-full max-w-5xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl relative">
            <button
              onClick={() => setShowTemplatesModal(false)}
              className="absolute top-6 right-6 w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] flex items-center justify-center text-[#9CA3AF] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-1">
              <div className="w-9 h-9 rounded-xl bg-[#EF4444]/20 border border-[#EF4444]/40 flex items-center justify-center text-[#EF4444]">
                📐
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Templates Arquiteturais de Módulo</h3>
                <p className="text-xs text-[#9CA3AF]">
                  Selecione um formato padronizado com prévia visual da experiência que o aluno terá
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-6 mt-6">
              <div className="space-y-3">
                {Object.values(MODULE_TEMPLATES).map((tmpl: ModuleTemplate) => (
                  <div
                    key={tmpl.key}
                    onClick={() => setPreviewTemplateKey(tmpl.key)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                      previewTemplateKey === tmpl.key
                        ? 'bg-[#EF4444]/10 border-[#EF4444] shadow-[0_0_20px_rgba(239,68,68,0.25)]'
                        : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">📐</span>
                        <h4 className="text-sm font-bold text-white">{tmpl.title}</h4>
                      </div>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-[#9CA3AF]">
                        {tmpl.steps.length} etapas
                      </span>
                    </div>
                    <p className="text-xs text-[#9CA3AF] leading-relaxed mb-3">{tmpl.description}</p>
                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                      <span className="text-[11px] text-[#ff8a8e]">Tempo: 15 min</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleApplyTemplate(tmpl);
                        }}
                        className="px-3 py-1 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold transition-all shadow-md active:scale-95"
                      >
                        Aplicar Template
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-[#141318] border border-white/[0.08] rounded-2xl p-4 flex flex-col">
                <span className="text-xs font-bold text-[#b5b0ae] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#EF4444]" /> Prévia da Interface do Aluno
                </span>
                <div className="flex-1 min-h-[300px] flex items-center justify-center">
                  <TemplateVisualPreview template={MODULE_TEMPLATES[previewTemplateKey] || MODULE_TEMPLATES.standard} onApply={() => handleApplyTemplate(MODULE_TEMPLATES[previewTemplateKey] || MODULE_TEMPLATES.standard)} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Inserir Novo Nodo Entre Etapas */}
      {insertAfterIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0f0e13] border border-white/[0.12] rounded-3xl w-full max-w-md p-6 shadow-2xl relative">
            <button
              onClick={() => setInsertAfterIndex(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] flex items-center justify-center text-[#9CA3AF] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-lg font-bold text-white mb-1">Inserir Nova Etapa</h3>
            <p className="text-xs text-[#9CA3AF] mb-5">
              Escolha o modelo de exercício a ser posicionado após a etapa {insertAfterIndex + 1}:
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleInsertNode('questions')}
                className="w-full p-3.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-between text-left transition-colors group"
              >
                <div>
                  <div className="text-sm font-bold text-white group-hover:text-[#EF4444] transition-colors">
                    Perguntas e Respostas
                  </div>
                  <div className="text-xs text-[#9CA3AF]">Múltipla escolha (Hiragana ↔ Romaji)</div>
                </div>
                <Plus className="w-5 h-5 text-[#EF4444]" />
              </button>

              <button
                type="button"
                onClick={() => handleInsertNode('writing')}
                className="w-full p-3.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-between text-left transition-colors group"
              >
                <div>
                  <div className="text-sm font-bold text-white group-hover:text-[#EF4444] transition-colors">
                    Prática de Caligrafia
                  </div>
                  <div className="text-xs text-[#9CA3AF]">Traçado guiado e livre com pincel</div>
                </div>
                <Plus className="w-5 h-5 text-[#EF4444]" />
              </button>

              <button
                type="button"
                onClick={() => handleInsertNode('words')}
                className="w-full p-3.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-between text-left transition-colors group"
              >
                <div>
                  <div className="text-sm font-bold text-white group-hover:text-[#EF4444] transition-colors">
                    Palavras e Vocabulário
                  </div>
                  <div className="text-xs text-[#9CA3AF]">Exercício com palavras compostas</div>
                </div>
                <Plus className="w-5 h-5 text-[#EF4444]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Edição Direta de Nodo Específico */}
      {editingNodeIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0f0e13] border border-white/[0.12] rounded-3xl w-full max-w-lg p-6 sm:p-7 shadow-2xl relative">
            <button
              onClick={() => setEditingNodeIndex(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] flex items-center justify-center text-[#9CA3AF] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-lg font-bold text-white mb-1">Configurar Etapa {editingNodeIndex + 1}</h3>
            <p className="text-xs text-[#9CA3AF] mb-5">
              Edite as propriedades pedagógicas e técnicas deste nó na montanha
            </p>

            <div className="space-y-4">
              <div>
                <label className="text-xs text-[#9CA3AF] block mb-1">Título da Etapa</label>
                <input
                  type="text"
                  value={nodeForm.title}
                  onChange={(e) => setNodeForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full bg-white/[0.05] border border-white/[0.1] rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-[#EF4444]"
                />
              </div>

              <div>
                <label className="text-xs text-[#9CA3AF] block mb-1">Descrição</label>
                <textarea
                  value={nodeForm.description}
                  onChange={(e) => setNodeForm((p) => ({ ...p, description: e.target.value }))}
                  rows={2}
                  className="w-full bg-white/[0.05] border border-white/[0.1] rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-[#EF4444] resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-[#9CA3AF] block mb-1">Identificador (Key)</label>
                  <input
                    type="text"
                    value={nodeForm.key}
                    onChange={(e) => setNodeForm((p) => ({ ...p, key: e.target.value }))}
                    className="w-full bg-white/[0.05] border border-white/[0.1] rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-[#EF4444]"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#9CA3AF] block mb-1">Qtd. Questões</label>
                  <input
                    type="number"
                    min="4"
                    max="30"
                    value={nodeForm.questionCount}
                    onChange={(e) => setNodeForm((p) => ({ ...p, questionCount: Number(e.target.value) || 8 }))}
                    className="w-full bg-white/[0.05] border border-white/[0.1] rounded-xl px-3 py-2 text-sm text-white outline-none focus:border-[#EF4444]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingNodeIndex(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#9CA3AF] hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveNodeEdit}
                  className="px-5 py-2 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold transition-all shadow-md active:scale-95"
                >
                  Atualizar Etapa
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER: Visualização dos Desenhos dos Alunos */}
      {showDrawingsDrawer && (
        <StudentDrawingsView onBack={() => setShowDrawingsDrawer(false)} />
      )}
    </div>
  );
}

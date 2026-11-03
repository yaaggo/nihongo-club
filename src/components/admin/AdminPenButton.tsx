'use client';

import React, { useRef, useState, useEffect } from 'react';
import { PenTool, Eye, EyeOff, Save, X, CheckCircle2, Sparkles, Loader2 } from 'lucide-react';

interface AdminPenButtonProps {
  isEditMode: boolean;
  onToggleEditMode: () => void;
  simulateStudentView?: boolean;
  onToggleStudentView?: () => void;
  hasUnsavedChanges?: boolean;
  onSave?: () => void;
  isSaving?: boolean;
  saveToast?: string | null;
  modeLabel?: string;
}

export function AdminPenButton({
  isEditMode,
  onToggleEditMode,
  simulateStudentView = false,
  onToggleStudentView,
  hasUnsavedChanges = false,
  onSave,
  isSaving = false,
  saveToast,
  modeLabel = 'Modo Edição Ativo',
}: AdminPenButtonProps) {
  const clickTimer = useRef<NodeJS.Timeout | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2400);
  }

  function handleClick() {
    if (clickTimer.current) {
      // Duplo clique detectado: ativa/desativa Visão do Aluno!
      clearTimeout(clickTimer.current);
      clickTimer.current = null;
      if (onToggleStudentView) {
        onToggleStudentView();
        showToast(
          simulateStudentView
            ? '⚡ Modo Administrador Restaurado'
            : '👁️ Visão do Aluno Ativada (Bloqueios Ativos)'
        );
      }
    } else {
      // Primeiro clique: aguarda 240ms para confirmar se é simples ou duplo
      clickTimer.current = setTimeout(() => {
        clickTimer.current = null;
        onToggleEditMode();
        showToast(isEditMode ? 'Edição Desativada' : '✏️ Modo de Edição Ativo');
      }, 240);
    }
  }

  // Tecla Escape para desativar modo de edição
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isEditMode) {
        onToggleEditMode();
        showToast('Edição Desativada');
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditMode, onToggleEditMode]);

  return (
    <>
      {/* 1. Botão Discreto de Caneta de Tinta no Canto Superior Direito */}
      <div className="fixed top-24 right-4 sm:top-24 sm:right-6 lg:top-28 lg:right-8 z-40 flex items-center gap-2">
        {/* Barra Flutuante de Edição Ativa (Aparece quando isEditMode está ativo) */}
        {isEditMode && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[rgba(14,13,18,0.96)] backdrop-blur-2xl border border-[#EF4444]/60 shadow-[0_8px_30px_rgba(239,68,68,0.35)] animate-in fade-in slide-in-from-right-3">
            <span className="text-xs font-bold text-[#EF4444] flex items-center gap-1.5 select-none pl-1">
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              <span className="hidden sm:inline">{modeLabel}</span>
            </span>

            {onSave && (
              <button
                type="button"
                onClick={onSave}
                disabled={isSaving}
                className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer ${
                  hasUnsavedChanges
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/40 animate-pulse'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
                title="Salvar todas as alterações feitas na tela"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{isSaving ? 'Salvando...' : 'Salvar Alterações'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleEditMode}
              className="p-1 rounded-lg text-[#9CA3AF] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Sair do modo de edição (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* O Botão da Caneta de Tinta */}
        <button
          type="button"
          onClick={handleClick}
          title="Clique: Ativar Modo de Edição Ativa | Duplo Clique: Alternar Visão do Aluno"
          aria-label="Botão de Administração (Caneta de Tinta)"
          className={`w-11 h-11 rounded-2xl border flex items-center justify-center transition-all duration-200 active:scale-95 group cursor-pointer shadow-lg backdrop-blur-xl ${
            simulateStudentView
              ? 'bg-amber-500/90 hover:bg-amber-400 text-black border-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.6)] ring-2 ring-amber-400'
              : isEditMode
              ? 'bg-[#EF4444] text-white border-white shadow-[0_0_24px_rgba(239,68,68,0.7)] ring-2 ring-[#EF4444]'
              : hasUnsavedChanges
              ? 'bg-[rgba(16,16,22,0.9)] hover:bg-[rgba(26,26,36,0.95)] border-emerald-500 text-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.4)]'
              : 'bg-[rgba(16,16,22,0.85)] hover:bg-[rgba(26,26,36,0.95)] border-[#EF4444]/40 hover:border-[#EF4444] text-[#EF4444] hover:text-white shadow-[0_8px_30px_rgba(0,0,0,0.6),0_0_15px_rgba(239,68,68,0.25)]'
          }`}
        >
          {simulateStudentView ? (
            <Eye className="w-5 h-5 transition-transform group-hover:scale-110" />
          ) : (
            <PenTool
              className={`w-5 h-5 transition-transform duration-200 ${
                isEditMode
                  ? 'rotate-[-15deg] scale-110'
                  : 'group-hover:rotate-[-12deg] group-hover:scale-110'
              }`}
            />
          )}

          {/* Ponto indicador de status */}
          <span
            className={`absolute top-1 right-1 w-2.5 h-2.5 rounded-full ${
              simulateStudentView
                ? 'bg-black'
                : isEditMode
                ? 'bg-white'
                : hasUnsavedChanges
                ? 'bg-emerald-400'
                : 'bg-[#EF4444]'
            } shadow-[0_0_6px_currentColor] animate-pulse`}
          />
        </button>
      </div>

      {/* 2. Toast Rápido de Feedback Visual */}
      {(toastMessage || saveToast) && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-[rgba(14,13,18,0.95)] backdrop-blur-xl border border-white/10 text-white text-xs font-semibold shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-[#EF4444]" />
          <span>{toastMessage || saveToast}</span>
        </div>
      )}
    </>
  );
}

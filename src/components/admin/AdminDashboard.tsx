'use client';

import React, { useState, useEffect, useCallback } from 'react';
import type { SessionUser, Stage, Module, Character, Word, Exercise, StageChallenge } from '@/types';
import type { AdminDashboardData } from '@/lib/db';
import { StudentAnalyticsView } from './StudentAnalyticsView';
import { StudentDrawingsView } from './StudentDrawingsView';
import { ModuleManagementView } from './ModuleManagementView';
import { ExerciseManagementView } from './ExerciseManagementView';
import { QuestionSandboxView } from './QuestionSandboxView';
import {
  BarChart3,
  Layers,
  Sliders,
  Sparkles,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  Loader2,
  AlertTriangle,
  PenTool,
} from 'lucide-react';

interface AdminDashboardProps {
  user: SessionUser;
}

type TabKey = 'analytics' | 'drawings' | 'modules' | 'exercises' | 'sandbox';

interface ContentData {
  stages: Stage[];
  modules: Module[];
  characters: Character[];
  words: Word[];
  exercises: Exercise[];
  challenges: StageChallenge[];
}

export function AdminDashboard({ user }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('analytics');

  const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null);
  const [contentData, setContentData] = useState<ContentData | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAllData = useCallback(async () => {
    try {
      const [dashRes, contentRes] = await Promise.all([
        fetch('/api/admin/dashboard'),
        fetch('/api/admin/content'),
      ]);

      if (!dashRes.ok) throw new Error('Falha ao carregar métricas do painel');
      if (!contentRes.ok) throw new Error('Falha ao carregar conteúdo de módulos');

      const dashJson = await dashRes.json();
      const contentJson = await contentRes.json();

      setDashboardData(dashJson.data);
      setContentData(contentJson.data);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadAllData();
  }

  const tabs = [
    { key: 'analytics' as TabKey, label: 'Analytics & Alunos', icon: BarChart3, badge: dashboardData ? `${dashboardData.kpis.totalStudents} alunos` : undefined },
    { key: 'drawings' as TabKey, label: 'Desenhos & Caligrafia', icon: PenTool, badge: 'Canvas Shodō' },
    { key: 'modules' as TabKey, label: 'Módulos & Conteúdo', icon: Layers, badge: contentData ? `${contentData.modules.length} módulos` : undefined },
    { key: 'exercises' as TabKey, label: 'Exercícios', icon: Sliders, badge: contentData ? `${contentData.exercises.length} configs` : undefined },
    { key: 'sandbox' as TabKey, label: 'Sandbox de Questões', icon: Sparkles, badge: '11 modelos' },
  ];

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-10 h-10 text-[#EF4444] animate-spin" />
        <p className="text-sm text-[#9CA3AF]">Carregando Painel Administrativo...</p>
      </div>
    );
  }

  if (error && !dashboardData) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
        <div className="w-14 h-14 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444] mb-4">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-white mb-2">Erro ao carregar painel</h3>
        <p className="text-xs text-[#9CA3AF] mb-6">{error}</p>
        <button
          onClick={loadAllData}
          className="px-5 py-2.5 rounded-xl bg-[#EF4444] hover:bg-[#D9383A] text-xs font-semibold text-white shadow-lg shadow-[#EF4444]/25 transition-all"
        >
          Tentar Novamente
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16">
      {/* 1. Header do Painel com Smoked Glassmorphism */}
      <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        {/* Glow de fundo */}
        <div className="absolute -top-16 -right-16 w-64 h-64 bg-[#EF4444]/15 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/30 text-xs font-semibold text-[#EF4444]">
                <ShieldCheck className="w-3.5 h-3.5" />
                Administrador Master
              </span>
              <span className="text-xs text-[#9CA3AF]">@{user.username}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-2.5">
              Painel de Controle & Gestão Pedagógica
            </h1>
            <p className="text-xs sm:text-sm text-[#9CA3AF] mt-1">
              Monitore o progresso dos estudantes, inspecione desenhos de caligrafia, configure a trilha e teste exercícios interativamente.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-white border border-white/[0.1] transition-all hover:scale-[1.02] active:scale-98"
              title="Atualizar dados"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#EF4444]' : 'text-[#9CA3AF]'}`} />
              <span>{refreshing ? 'Atualizando...' : 'Sincronizar'}</span>
            </button>
          </div>
        </div>

        {/* 2. Barra de Navegação das 5 Abas Principais */}
        <div className="flex items-center gap-2 mt-8 pt-6 border-t border-white/[0.08] overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;

            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2.5 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#EF4444] text-white shadow-lg shadow-[#EF4444]/25 scale-[1.02]'
                    : 'bg-white/[0.03] text-[#9CA3AF] hover:text-white hover:bg-white/[0.06] border border-white/[0.05]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-[#9CA3AF]'}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                      isActive
                        ? 'bg-black/30 text-white'
                        : 'bg-white/[0.06] text-[#9CA3AF]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Renderização da Aba Ativa */}
      <div>
        {activeTab === 'analytics' && dashboardData && (
          <StudentAnalyticsView data={dashboardData} onRefresh={loadAllData} />
        )}

        {activeTab === 'drawings' && (
          <StudentDrawingsView />
        )}

        {activeTab === 'modules' && contentData && (
          <ModuleManagementView
            stages={contentData.stages}
            modules={contentData.modules}
            characters={contentData.characters}
            words={contentData.words}
            exercises={contentData.exercises}
            onRefresh={loadAllData}
          />
        )}

        {activeTab === 'exercises' && contentData && (
          <ExerciseManagementView
            modules={contentData.modules}
            exercises={contentData.exercises}
            onRefresh={loadAllData}
            onJumpToSandbox={() => setActiveTab('sandbox')}
          />
        )}

        {activeTab === 'sandbox' && (
          <QuestionSandboxView />
        )}
      </div>
    </div>
  );
}

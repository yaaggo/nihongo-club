'use client';

import React, { useState } from 'react';
import type { AdminDashboardData } from '@/lib/db';
import {
  Users,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Clock,
  Search,
  ChevronRight,
  Volume2,
  AlertTriangle,
  Award,
  Calendar,
  X,
  Target,
  BarChart3,
  Activity,
} from 'lucide-react';

interface StudentAnalyticsViewProps {
  data: AdminDashboardData;
  onRefresh: () => void;
}

export function StudentAnalyticsView({ data, onRefresh }: StudentAnalyticsViewProps) {
  const [search, setSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<AdminDashboardData['students'][0] | null>(null);

  const filteredStudents = data.students.filter(
    (s) =>
      s.username.toLowerCase().includes(search.toLowerCase()) ||
      s.display_name.toLowerCase().includes(search.toLowerCase())
  );

  function playAudio(text: string) {
    if (typeof window === 'undefined') return;
    try {
      const audio = new Audio(`/api/audio/tts?text=${encodeURIComponent(text)}`);
      audio.play().catch(() => {});
    } catch {}
  }

  function formatDuration(ms: number | null | undefined) {
    if (!ms) return '—';
    const sec = (ms / 1000).toFixed(1);
    return `${sec}s`;
  }

  function formatDate(iso: string) {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* 1. KPIs Top Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Alunos */}
        <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-5 shadow-lg relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-[#EF4444]/10 rounded-full blur-2xl group-hover:bg-[#EF4444]/20 transition-colors pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">Alunos Cadastrados</span>
            <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#EF4444]">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-bold text-white tracking-tight">{data.kpis.totalStudents}</div>
            <p className="text-xs text-[#9CA3AF] mt-1">Base ativa de aprendizes</p>
          </div>
        </div>

        {/* Tentativas de Exercícios */}
        <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-5 shadow-lg relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/10 rounded-full blur-2xl group-hover:bg-blue-500/20 transition-colors pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">Tentativas Totais</span>
            <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-blue-400">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-bold text-white tracking-tight">{data.kpis.totalAttempts}</div>
            <p className="text-xs text-[#9CA3AF] mt-1">{data.kpis.completedAttempts} finalizadas com sucesso</p>
          </div>
        </div>

        {/* Precisão Média Global */}
        <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-5 shadow-lg relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl group-hover:bg-emerald-500/20 transition-colors pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">Precisão Global</span>
            <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white tracking-tight">{data.kpis.avgAccuracyPercent}%</span>
            <span className="text-xs text-emerald-400 font-medium">taxa de acerto</span>
          </div>
          <div className="mt-2 w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-[#EF4444]"
              style={{ width: `${Math.min(100, Math.max(0, data.kpis.avgAccuracyPercent))}%` }}
            />
          </div>
        </div>

        {/* Média Tempo Recorde */}
        <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-5 shadow-lg relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl group-hover:bg-amber-500/20 transition-colors pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">Média Speedrun</span>
            <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-3xl font-bold text-white tracking-tight">
              {formatDuration(data.kpis.avgSpeedrunTimeMs)}
            </div>
            <p className="text-xs text-[#9CA3AF] mt-1">Tempo médio de conclusão</p>
          </div>
        </div>
      </div>

      {/* 2. Dificuldade & O Que Mais Erram (Radar de Erros) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Caracteres Críticos */}
        <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444]">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">O Que os Alunos Mais Erram</h3>
                <p className="text-xs text-[#9CA3AF]">Caracteres Hiragana com maior taxa de erro</p>
              </div>
            </div>
            <span className="text-xs text-[#EF4444] font-medium bg-[#EF4444]/10 border border-[#EF4444]/20 px-2.5 py-1 rounded-full">
              Atenção Pedagógica
            </span>
          </div>

          <div className="space-y-3.5 mt-4">
            {data.errorAnalysis.trickyCharacters.map((char, index) => {
              return (
                <div
                  key={char.character}
                  className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.05] hover:border-white/[0.12] transition-colors"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="w-6 text-xs font-semibold text-[#9CA3AF]">#{index + 1}</span>
                    <button
                      onClick={() => playAudio(char.character)}
                      title="Ouvir som do caractere"
                      className="w-11 h-11 rounded-xl bg-[rgba(239,68,68,0.12)] border border-[#EF4444]/30 flex items-center justify-center text-white hover:scale-105 hover:bg-[#EF4444] transition-all group"
                    >
                      <span className="font-sans-jp text-xl font-bold group-hover:text-white text-[#EF4444]">
                        {char.character}
                      </span>
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white font-mono">({char.romaji})</span>
                        <span className="text-xs text-[#9CA3AF]">Caractere Hiragana</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="w-24 h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              char.accuracyPercent >= 85
                                ? 'bg-emerald-500'
                                : char.accuracyPercent >= 70
                                  ? 'bg-amber-500'
                                  : 'bg-[#EF4444]'
                            }`}
                            style={{ width: `${char.accuracyPercent}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-[#9CA3AF]">{char.accuracyPercent}% acerto</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#EF4444]">
                      <XCircle className="w-3.5 h-3.5" />
                      {char.errorCount} erros
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dificuldade por Tipo de Exercício */}
        <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">Taxa de Erro por Tipo de Exercício</h3>
                <p className="text-xs text-[#9CA3AF]">Quais modalidades desafiam mais os alunos</p>
              </div>
            </div>
          </div>

          <div className="space-y-4 mt-5">
            {data.errorAnalysis.byExerciseType.map((item) => (
              <div key={item.type} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white font-medium">{item.label}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[#9CA3AF]">{item.totalAttempts} tentativas</span>
                    <span
                      className={`font-semibold ${
                        item.errorRate > 25 ? 'text-[#EF4444]' : item.errorRate > 15 ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {item.errorRate}% taxa de erro
                    </span>
                  </div>
                </div>
                <div className="w-full h-2 bg-white/[0.06] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      item.errorRate > 25
                        ? 'bg-[#EF4444]'
                        : item.errorRate > 15
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.max(4, item.errorRate)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Tabela de Alunos & Desempenho Individual */}
      <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-white">Desempenho dos Alunos</h3>
            <p className="text-xs text-[#9CA3AF]">Acompanhe acertos, erros e velocidade de cada usuário</p>
          </div>
          <div className="relative min-w-[260px]">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome ou @usuário..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#EF4444]"
            />
          </div>
        </div>

        {/* Tabela */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/[0.06] text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                <th className="py-3 px-4">Aluno</th>
                <th className="py-3 px-4">Etapas Concluídas</th>
                <th className="py-3 px-4">Tentativas</th>
                <th className="py-3 px-4">Precisão</th>
                <th className="py-3 px-4">Erros Totais</th>
                <th className="py-3 px-4">Melhor Tempo</th>
                <th className="py-3 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[#9CA3AF]">
                    Nenhum aluno encontrado com o filtro aplicado.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st) => (
                  <tr
                    key={st.id}
                    onClick={() => setSelectedStudent(st)}
                    className="hover:bg-white/[0.02] cursor-pointer transition-colors group"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#1F1F24] border border-white/[0.1] flex items-center justify-center overflow-hidden text-xs font-semibold text-white">
                          {st.avatar_url ? (
                            <img src={st.avatar_url} alt={st.display_name} className="w-full h-full object-cover" />
                          ) : (
                            st.display_name.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-white group-hover:text-[#EF4444] transition-colors">
                            {st.display_name}
                          </p>
                          <p className="text-xs text-[#9CA3AF]">@{st.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs font-medium text-amber-300">
                        <Award className="w-3.5 h-3.5" />
                        {st.completedSteps} etapas
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-white text-xs">
                      {st.totalAttempts} rodadas
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-semibold ${
                            st.accuracyPercent >= 80
                              ? 'text-emerald-400'
                              : st.accuracyPercent >= 60
                                ? 'text-amber-400'
                                : 'text-[#EF4444]'
                          }`}
                        >
                          {st.accuracyPercent}%
                        </span>
                        <div className="w-16 h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              st.accuracyPercent >= 80
                                ? 'bg-emerald-400'
                                : st.accuracyPercent >= 60
                                  ? 'bg-amber-400'
                                  : 'bg-[#EF4444]'
                            }`}
                            style={{ width: `${st.accuracyPercent}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#EF4444]">
                      {st.totalIncorrect} erros
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#9CA3AF]">
                      {formatDuration(st.bestTimeMs)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedStudent(st);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-xs text-white border border-white/[0.08] transition-colors"
                      >
                        Ver Detalhes
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Feed de Atividades Recentes */}
      <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Feed em Tempo Real</h3>
              <p className="text-xs text-[#9CA3AF]">Últimas interações e resoluções registradas no sistema</p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-white/[0.04]">
          {data.recentActivity.map((act) => {
            const acc = act.accuracy ?? 100;
            return (
              <div key={act.id} className="py-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-white/[0.05] border border-white/[0.1] flex items-center justify-center overflow-hidden text-xs font-semibold text-white">
                    {act.avatar_url ? (
                      <img src={act.avatar_url} alt={act.display_name} className="w-full h-full object-cover" />
                    ) : (
                      act.display_name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-white">{act.display_name}</span>
                      <span className="text-[11px] text-[#9CA3AF]">@{act.username}</span>
                    </div>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">{act.detail}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                      acc >= 80
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : acc >= 50
                          ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                          : 'bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30'
                    }`}
                  >
                    {acc}% precisão
                  </span>
                  <span className="text-[11px] text-[#9CA3AF] hidden sm:inline">{formatDate(act.timestamp)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal / Drawer Detalhado do Aluno */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#121218] border border-white/[0.12] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative">
            <button
              onClick={() => setSelectedStudent(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] flex items-center justify-center text-[#9CA3AF] hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Cabeçalho do Aluno */}
            <div className="flex items-center gap-4 pb-6 border-b border-white/[0.08]">
              <div className="w-16 h-16 rounded-full bg-[#1F1F24] border-2 border-[#EF4444]/40 flex items-center justify-center text-lg font-bold text-white overflow-hidden shadow-lg">
                {selectedStudent.avatar_url ? (
                  <img
                    src={selectedStudent.avatar_url}
                    alt={selectedStudent.display_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  selectedStudent.display_name.slice(0, 2).toUpperCase()
                )}
              </div>
              <div>
                <h4 className="text-xl font-bold text-white">{selectedStudent.display_name}</h4>
                <p className="text-xs text-[#9CA3AF]">@{selectedStudent.username}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-xs px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300">
                    {selectedStudent.completedSteps} etapas concluídas
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-md bg-white/[0.06] text-white">
                    {selectedStudent.mnemonicsCount} mnemônicas salvas
                  </span>
                </div>
              </div>
            </div>

            {/* Métricas do Aluno */}
            <div className="grid grid-cols-3 gap-3 my-6">
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center">
                <span className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">Tentativas</span>
                <p className="text-xl font-bold text-white mt-1">{selectedStudent.totalAttempts}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center">
                <span className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">Precisão</span>
                <p className="text-xl font-bold text-emerald-400 mt-1">{selectedStudent.accuracyPercent}%</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center">
                <span className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">Erros Acumulados</span>
                <p className="text-xl font-bold text-[#EF4444] mt-1">{selectedStudent.totalIncorrect}</p>
              </div>
            </div>

            {/* Diagnóstico Pedagógico do Aluno */}
            <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/25 space-y-2">
              <div className="flex items-center gap-2 text-[#EF4444] text-xs font-semibold">
                <AlertTriangle className="w-4 h-4" />
                Diagnóstico de Dificuldade Individual
              </div>
              <p className="text-xs text-[#E5E7EB] leading-relaxed">
                {selectedStudent.accuracyPercent >= 85
                  ? 'Este aluno demonstra alta retenção cognitiva e precisão consistente em exercícios de reconhecimento e escrita.'
                  : selectedStudent.accuracyPercent >= 70
                    ? 'Desempenho estável, porém com hesitações recorrentes entre vogais similares (especialmente "お" e "あ"). Recomenda-se reforço em exercícios sonoros.'
                    : 'Taxa de erro elevada. O aluno pode se beneficiar de revisões de mnemônica inicial e redução do ritmo no modo tempo.'}
              </p>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setSelectedStudent(null)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white transition-colors"
              >
                Fechar Detalhes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

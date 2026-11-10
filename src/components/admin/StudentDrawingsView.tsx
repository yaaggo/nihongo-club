'use client';
import Image from 'next/image';
import { playJapaneseText } from '@/lib/audio/speech';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  PenTool,
  Volume2,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  X,
  Loader2,
} from 'lucide-react';

interface DrawingItem {
  id: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  character_id: string;
  character_kana: string;
  character_romaji: string;
  phase: 'trace' | 'free';
  stroke_count: number;
  expected_strokes: number;
  status: 'correct' | 'warning' | 'error';
  created_at: string;
  svg: string;
}

interface DrawingStats {
  totalDrawings: number;
  accuracyRate: number;
  mostStruggledCharacter: {
    character: string;
    romaji: string;
    expectedStrokes: number;
    avgStrokes: number;
    errorRate: number;
    commonIssue: string;
  };
  secondStruggledCharacter: {
    character: string;
    romaji: string;
    expectedStrokes: number;
    avgStrokes: number;
    errorRate: number;
    commonIssue: string;
  };
}

interface StudentDrawingsViewProps {
  onBack?: () => void;
}

export function StudentDrawingsView({ onBack }: StudentDrawingsViewProps = {}) {
  const [drawings, setDrawings] = useState<DrawingItem[]>([]);
  const [stats, setStats] = useState<DrawingStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedKana, setSelectedKana] = useState<string>('all');
  const [selectedPhase, setSelectedPhase] = useState<'all' | 'trace' | 'free'>('all');

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && onBack) {
        onBack();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack]);

  useEffect(() => {
    async function loadDrawings() {
      try {
        const res = await fetch('/api/admin/drawings');
        if (res.ok) {
          const json = await res.json();
          setDrawings(json.drawings || []);
          setStats(json.stats || null);
        }
      } catch {
      } finally {
        setLoading(false);
      }
    }
    loadDrawings();
  }, []);

  function playAudio(text: string) {
    if (typeof window === 'undefined') return;
    playJapaneseText(text);
  }

  function formatDate(iso: string) {
    try {
      return new Date(iso).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  }

  const filtered = drawings.filter((d) => {
    if (selectedKana !== 'all' && d.character_kana !== selectedKana) return false;
    if (selectedPhase !== 'all' && d.phase !== selectedPhase) return false;
    return true;
  });

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-[#EF4444] animate-spin" />
        <p className="text-xs text-[#9CA3AF]">Carregando galeria de caligrafia dos alunos...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 0. Barra Superior com Botão de Voltar Evidente */}
      <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
        {onBack ? (
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-[#EF4444] text-white text-xs font-bold border border-white/[0.12] transition-all hover:scale-[1.02] active:scale-98 shadow-lg"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Voltar para a Trilha</span>
          </button>
        ) : (
          <Link
            href="/stage/hiragana"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-[#EF4444] text-white text-xs font-bold border border-white/[0.12] transition-all hover:scale-[1.02] active:scale-98 shadow-lg"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Voltar para a Trilha</span>
          </Link>
        )}

        {onBack && (
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] text-xs text-[#9CA3AF] hover:text-white transition-colors"
            title="Fechar (Esc)"
          >
            <span className="text-[11px]">Fechar</span>
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 1. Header & Diagnóstico de Dificuldade de Caligrafia */}
      <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444]">
              <PenTool className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white">Galeria de Caligrafia & Traçado dos Alunos</h3>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#EF4444]/15 text-[#EF4444] font-semibold border border-[#EF4444]/30">
                  Inspeção Visual de Escrita
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF]">
                Examine os desenhos reais feitos pelos alunos no canvas, ordem e quantidade de traços aplicados
              </p>
            </div>
          </div>
        </div>

        {/* Diagnóstico de O que Mais Erram no Traçado */}
        {stats && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4 pt-6 border-t border-white/[0.06]">
            {/* Top 1 Erro de Escrita */}
            <div className="p-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/25 flex items-start gap-4">
              <button
                onClick={() => playAudio(stats.mostStruggledCharacter.character)}
                className="w-14 h-14 rounded-xl bg-[#15151C] border border-[#EF4444]/40 flex items-center justify-center font-sans-jp text-3xl font-bold text-white hover:scale-105 transition-transform shrink-0 shadow-lg"
                title="Ouvir som"
              >
                {stats.mostStruggledCharacter.character}
              </button>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#EF4444] uppercase tracking-wider">
                    Maior Taxa de Hesitação (#{1})
                  </span>
                  <span className="text-[11px] px-2 py-0.2 rounded bg-[#EF4444]/20 text-[#EF4444] font-semibold">
                    {stats.mostStruggledCharacter.errorRate}% erros de traço
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white">
                  Caractere &quot;{stats.mostStruggledCharacter.character}&quot; ({stats.mostStruggledCharacter.romaji}) — {stats.mostStruggledCharacter.expectedStrokes} traços
                </h4>
                <p className="text-xs text-[#D1D5DB] leading-relaxed">
                  {stats.mostStruggledCharacter.commonIssue}
                </p>
              </div>
            </div>

            {/* Top 2 Erro de Escrita */}
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-4">
              <button
                onClick={() => playAudio(stats.secondStruggledCharacter.character)}
                className="w-14 h-14 rounded-xl bg-[#15151C] border border-amber-500/40 flex items-center justify-center font-sans-jp text-3xl font-bold text-white hover:scale-105 transition-transform shrink-0 shadow-lg"
                title="Ouvir som"
              >
                {stats.secondStruggledCharacter.character}
              </button>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                    Segundo Mais Desafiador (#{2})
                  </span>
                  <span className="text-[11px] px-2 py-0.2 rounded bg-amber-500/20 text-amber-300 font-semibold">
                    {stats.secondStruggledCharacter.errorRate}% erros de traço
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white">
                  Caractere &quot;{stats.secondStruggledCharacter.character}&quot; ({stats.secondStruggledCharacter.romaji}) — {stats.secondStruggledCharacter.expectedStrokes} traços
                </h4>
                <p className="text-xs text-[#D1D5DB] leading-relaxed">
                  {stats.secondStruggledCharacter.commonIssue}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Barra de Filtros */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[rgba(18,18,24,0.5)] backdrop-blur-md p-4 rounded-2xl border border-white/[0.06]">
        {/* Filtro por Caractere */}
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="text-xs text-[#9CA3AF] mr-1">Caractere:</span>
          {['all', 'あ', 'い', 'う', 'え', 'お'].map((k) => (
            <button
              key={k}
              onClick={() => setSelectedKana(k)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedKana === k
                  ? 'bg-[#EF4444] text-white shadow-md shadow-[#EF4444]/20'
                  : 'bg-white/[0.04] text-[#9CA3AF] hover:text-white hover:bg-white/[0.08]'
              } ${k !== 'all' ? 'font-sans-jp text-sm' : ''}`}
            >
              {k === 'all' ? 'Todos' : k}
            </button>
          ))}
        </div>

        {/* Filtro por Fase */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-[#9CA3AF] mr-1">Fase:</span>
          <button
            onClick={() => setSelectedPhase('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              selectedPhase === 'all'
                ? 'bg-white/[0.12] text-white'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            Todas
          </button>
          <button
            onClick={() => setSelectedPhase('trace')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              selectedPhase === 'trace'
                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            Modo Guiado (Trace)
          </button>
          <button
            onClick={() => setSelectedPhase('free')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              selectedPhase === 'free'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            Modo Livre (Memória)
          </button>
        </div>
      </div>

      {/* 3. Grid dos Desenhos Reais dos Alunos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((draw) => {
          const isWarning = draw.status === 'warning';

          return (
            <div
              key={draw.id}
              className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] hover:border-white/[0.16] rounded-2xl p-5 shadow-xl flex flex-col justify-between transition-all group"
            >
              <div>
                {/* Cabeçalho do Aluno */}
                <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-[#1A1A22] border border-white/[0.1] flex items-center justify-center text-xs font-bold text-white overflow-hidden">
                      {draw.avatar_url ? (
                        <Image unoptimized width={96} height={96} src={draw.avatar_url} alt={draw.display_name} className="w-full h-full object-cover" />
                      ) : (
                        draw.display_name.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">{draw.display_name}</h4>
                      <p className="text-[10px] text-[#9CA3AF]">@{draw.username}</p>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold border ${
                      draw.phase === 'trace'
                        ? 'bg-blue-500/15 text-blue-400 border-blue-500/30'
                        : 'bg-purple-500/15 text-purple-400 border-purple-500/30'
                    }`}
                  >
                    {draw.phase === 'trace' ? 'Traçado Guiado' : 'Modo Livre'}
                  </span>
                </div>

                {/* Canvas de Visualização do Desenho SVG */}
                <div className="my-4 relative aspect-square w-full rounded-xl bg-[#0d0d12] border border-white/[0.08] overflow-hidden flex items-center justify-center group-hover:border-[#EF4444]/40 transition-colors">
                  {/* Grade de auxílio caligráfica tradicional japonesa (cruz central sutil) */}
                  <div className="absolute inset-0 pointer-events-none">
                    <div className="w-full h-px bg-white/[0.05] absolute top-1/2 -translate-y-1/2" />
                    <div className="h-full w-px bg-white/[0.05] absolute left-1/2 -translate-x-1/2" />
                  </div>

                  {/* Render do SVG original feito pelo aluno */}
                  <div
                    className="w-full h-full p-4 flex items-center justify-center select-none"
                    dangerouslySetInnerHTML={{ __html: draw.svg }}
                  />

                  {/* Marca d'água no canto com o kanji oficial */}
                  <div className="absolute bottom-2 right-2.5 font-sans-jp text-lg font-bold text-white/20 select-none">
                    {draw.character_kana}
                  </div>
                </div>

                {/* Métricas do Traçado */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9CA3AF]">Caractere avaliado:</span>
                    <button
                      onClick={() => playAudio(draw.character_kana)}
                      className="flex items-center gap-1.5 font-bold text-white hover:text-[#EF4444] transition-colors"
                    >
                      <span className="font-sans-jp text-base">{draw.character_kana}</span>
                      <span className="font-mono text-xs">({draw.character_romaji})</span>
                      <Volume2 className="w-3.5 h-3.5 text-[#EF4444]" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#9CA3AF]">Traços executados:</span>
                    <span
                      className={`font-mono font-bold ${
                        isWarning ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {draw.stroke_count} traços (esperado: {draw.expected_strokes})
                    </span>
                  </div>
                </div>
              </div>

              {/* Status do Traçado */}
              <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1.5">
                  {isWarning ? (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-amber-400 font-medium">Traço adicional detectado</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 font-medium">Ordem e traços corretos</span>
                    </>
                  )}
                </div>

                <span className="text-[#6B7280]">{formatDate(draw.created_at)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

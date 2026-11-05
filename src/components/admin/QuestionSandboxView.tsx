'use client';
import { playJapaneseText } from '@/lib/audio/speech';

import React, { useState, useMemo } from 'react';
import type { QuestionKind, ClientQuestion } from '@/lib/exercises/generator';
import { QuestionAnswer } from '@/components/exercises/QuestionAnswer';
import { DifficultyBadge } from '@/components/exercises/DifficultyBadge';
import { QUESTION_DIFFICULTY } from '@/lib/exercises/difficulty';
import { hashAnswer, isAnswerCorrect, type QuestionFormat } from '@/lib/exercises/answers';
import { CONNECTION_RULES_PREFIX, connectionPairKey, encodeConnections, type ConnectionBoard, type ConnectionPair } from '@/lib/exercises/connections';
import {
  Volume2,
  Sparkles,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Code,
  Info,
  ArrowRight,
} from 'lucide-react';

interface QuestionModelMeta {
  kind: QuestionKind;
  name: string;
  category: 'audio' | 'choice' | 'typed' | 'tiles' | 'connections';
  categoryLabel: string;
  format: QuestionFormat;
  description: string;
  pedagogicalValue: string;
  sampleQuestion: ClientQuestion & { accepted: string[]; correctAnswer: string };
}

function connectionSample(words: boolean): QuestionModelMeta['sampleQuestion'] {
  const entries = words ? [['あい','ai'],['いえ','ie'],['うえ','ue'],['あお','ao'],['いい','ii'],['あう','au'],['かお','kao'],['えき','eki'],['いけ','ike'],['こえ','koe']] : [['あ','a'],['い','i'],['う','u'],['え','e'],['お','o'],['か','ka'],['き','ki'],['く','ku'],['け','ke'],['こ','ko']];
  const tiles = entries.flatMap(([kana,romaji],i) => i<6 ? [{id:`k${i}`,text:kana,script:'kana' as const},{id:`r${i}`,text:romaji,script:'romaji' as const}] : [{id:`${i%2?'r':'k'}${i}`,text:i%2?romaji:kana,script:i%2?'romaji' as const:'kana' as const}]);
  const pairs:ConnectionPair[]=Array.from({length:6},(_,i)=>[`k${i}`,`r${i}`]);
  const order=[0,9,4,3,12,5,10,15,6,11,8,1,14,7,2,13];
  const connections:ConnectionBoard={tiles:order.map(i=>tiles[i]),requiredPairs:4,pairHashes:pairs.map(pair=>hashAnswer(connectionPairKey(pair)))};
  const correctAnswer=encodeConnections(pairs.slice(0,4));
  return {id:`demo-${words?'word':'char'}-connections`,kind:words?'word-connections':'char-connections',difficulty:3,format:'connections',type:'char_to_romaji',prompt:'Conexões',options:[],connections,correctAnswer,accepted:[correctAnswer,CONNECTION_RULES_PREFIX+JSON.stringify(connections)]};
}

const QUESTION_CATALOG: QuestionModelMeta[] = [
  {kind:'char-connections',name:'Conexões de caracteres',category:'connections',categoryLabel:'Caça combinações',format:'connections',description:'Encontre quatro pares de hiragana e romaji em um grid 4×4 com peças extras.',pedagogicalValue:'Reconhecimento simultâneo de leituras, com correção dos pares errados e preservação dos corretos.',sampleQuestion:connectionSample(false)},
  {kind:'word-connections',name:'Conexões de palavras curtas',category:'connections',categoryLabel:'Caça combinações',format:'connections',description:'Versão ocasional com palavras curtas em hiragana e suas leituras.',pedagogicalValue:'Associação direta entre escrita e leitura de palavras de dois ou três hiraganas.',sampleQuestion:connectionSample(true)},
  // 1. Áudio Puro ➔ Hiragana
  {
    kind: 'audio-choice-char',
    name: 'Áudio Puro ➔ Hiragana',
    category: 'audio',
    categoryLabel: 'Audição & Reconhecimento',
    format: 'choice',
    description: 'O aluno escuta a pronúncia em áudio e deve identificar o caractere Hiragana correspondente sem nenhuma pista visual escrita.',
    pedagogicalValue: 'Treina a acuidade auditiva e associação fonética pura sem muletas ortográficas de Romaji.',
    sampleQuestion: {
      id: 'demo-audio-char-1',
      kind: 'audio-choice-char',
      format: 'choice',
      type: 'romaji_to_char',
      prompt: 'Ouça com atenção',
      promptSubtext: 'Selecione o caractere Hiragana correto correspondente ao áudio ouvido:',
      audioPrompt: 'あ',
      options: ['う', 'え', 'あ', 'お', 'い'],
      accepted: ['あ'],
      correctAnswer: 'あ',
    },
  },

  // 2. Áudio Puro ➔ Romaji
  {
    kind: 'audio-choice-romaji',
    name: 'Áudio Puro ➔ Romaji',
    category: 'audio',
    categoryLabel: 'Audição & Reconhecimento',
    format: 'choice',
    description: 'O aluno escuta a pronúncia em áudio e escolhe a grafia correta em Romaji.',
    pedagogicalValue: 'Valida se o estudante distingue fonemas sutis (ex: sons curtos vs longos, "o" vs "u").',
    sampleQuestion: {
      id: 'demo-audio-romaji-1',
      kind: 'audio-choice-romaji',
      format: 'choice',
      type: 'char_to_romaji',
      prompt: 'Ouça a pronúncia',
      promptSubtext: 'Qual é o som correspondente em alfabeto ocidental (Romaji)?',
      audioPrompt: 'お',
      options: ['a', 'i', 'u', 'e', 'o'],
      accepted: ['o'],
      correctAnswer: 'o',
    },
  },

  // 3. Hiragana ➔ Escolha Romaji
  {
    kind: 'char-choice-romaji',
    name: 'Hiragana ➔ Escolha Romaji',
    category: 'choice',
    categoryLabel: 'Múltipla Escolha',
    format: 'choice',
    description: 'Exibe o símbolo Hiragana em destaque e oferece todas as opções do módulo como botões estáticos.',
    pedagogicalValue: 'Fixação de leitura primária. O teclado completo de opções impede eliminação facilitada por chutes.',
    sampleQuestion: {
      id: 'demo-char-choice-1',
      kind: 'char-choice-romaji',
      format: 'choice',
      type: 'char_to_romaji',
      prompt: 'あ',
      promptSubtext: 'Qual é a leitura deste caractere Hiragana?',
      audioPrompt: 'あ',
      options: ['a', 'i', 'u', 'e', 'o'],
      accepted: ['a'],
      correctAnswer: 'a',
    },
  },

  // 4. Hiragana ➔ Digitação Romaji
  {
    kind: 'char-type-romaji',
    name: 'Hiragana ➔ Digitação Romaji',
    category: 'typed',
    categoryLabel: 'Digitação Ativa',
    format: 'typed',
    description: 'Exibe o caractere e exige que o estudante digite a leitura no teclado real sem opções na tela.',
    pedagogicalValue: 'Recall ativo sem suporte visual. Aumenta a retenção de longo prazo em até 70% comparado à escolha passiva.',
    sampleQuestion: {
      id: 'demo-char-type-1',
      kind: 'char-type-romaji',
      format: 'typed',
      type: 'char_to_romaji',
      prompt: 'え',
      promptSubtext: 'Digite a pronúncia correta em Romaji:',
      audioPrompt: 'え',
      options: [],
      accepted: ['e'],
      correctAnswer: 'e',
    },
  },

  // 5. Romaji ➔ Escolha Hiragana
  {
    kind: 'romaji-choice-char',
    name: 'Romaji ➔ Escolha Hiragana',
    category: 'choice',
    categoryLabel: 'Múltipla Escolha',
    format: 'choice',
    description: 'Exibe o fonema em Romaji e apresenta todas as opções do módulo em caracteres japoneses.',
    pedagogicalValue: 'Testa a memória visual rápida de símbolos japoneses com base na fala.',
    sampleQuestion: {
      id: 'demo-romaji-choice-1',
      kind: 'romaji-choice-char',
      format: 'choice',
      type: 'romaji_to_char',
      prompt: 'u',
      promptSubtext: 'Selecione o caractere Hiragana que representa este som:',
      options: ['お', 'あ', 'い', 'う', 'え'],
      accepted: ['う'],
      correctAnswer: 'う',
    },
  },

  // 6. Romaji ➔ Teclado Virtual de Caracteres
  {
    kind: 'romaji-tiles-chars',
    name: 'Romaji ➔ Teclado Virtual (Vogais)',
    category: 'tiles',
    categoryLabel: 'Teclado Virtual Sem Dicas',
    format: 'tiles',
    description: 'Apresenta todas as teclas do módulo permanentemente (como um teclado de digitação) sem que os botões desapareçam ao clicar.',
    pedagogicalValue: 'Simula a experiência de um teclado japonês real, forçando o aluno a localizar ativamente cada caractere.',
    sampleQuestion: {
      id: 'demo-romaji-tiles-1',
      kind: 'romaji-tiles-chars',
      format: 'tiles',
      type: 'romaji_to_char',
      prompt: 'i',
      promptSubtext: 'Monte a resposta tocando nas teclas japonesas abaixo:',
      options: ['あ', 'い', 'う', 'え', 'お'],
      accepted: ['い'],
      correctAnswer: 'い',
    },
  },

  // 7. Palavra Kana ➔ Escolha Romaji
  {
    kind: 'word-choice-romaji',
    name: 'Palavra Kana ➔ Escolha Romaji',
    category: 'choice',
    categoryLabel: 'Vocabulário & Palavras',
    format: 'choice',
    description: 'Exibe uma palavra completa em Hiragana e opções de leitura contendo significados e romanizações.',
    pedagogicalValue: 'Ensina leitura encadeada de múltiplos símbolos juntos formando substantivos e verbos reais.',
    sampleQuestion: {
      id: 'demo-word-choice-1',
      kind: 'word-choice-romaji',
      format: 'choice',
      type: 'char_to_romaji',
      prompt: 'あい',
      promptSubtext: 'Qual é a leitura correta desta palavra japonesa?',
      audioPrompt: 'あい',
      options: ['ai (amor)', 'ie (casa)', 'ue (em cima)', 'ao (azul)'],
      accepted: ['ai (amor)'],
      correctAnswer: 'ai (amor)',
    },
  },

  // 8. Palavra Kana ➔ Digitação Romaji
  {
    kind: 'word-type-romaji',
    name: 'Palavra Kana ➔ Digitação Romaji',
    category: 'typed',
    categoryLabel: 'Digitação Ativa',
    format: 'typed',
    description: 'O aluno deve ler a palavra em japonês e digitar fielmente a sequência fonética em Romaji.',
    pedagogicalValue: 'Desenvolve fluência de leitura rápida e escrita fonética precisa sem erros de digitação.',
    sampleQuestion: {
      id: 'demo-word-type-romaji-1',
      kind: 'word-type-romaji',
      format: 'typed',
      type: 'char_to_romaji',
      prompt: 'うえ',
      promptSubtext: 'Digite como se lê esta palavra em Romaji:',
      audioPrompt: 'うえ',
      options: [],
      accepted: ['ue'],
      correctAnswer: 'ue',
    },
  },

  // 9. Palavra Kana ➔ Digitação Significado
  {
    kind: 'word-type-meaning',
    name: 'Palavra Kana ➔ Digitação Significado',
    category: 'typed',
    categoryLabel: 'Vocabulário & Tradução',
    format: 'typed',
    description: 'Exibe a palavra em japonês e solicita o significado em português (com suporte a sinônimos flexíveis).',
    pedagogicalValue: 'Conecta o vocabulário japonês diretamente ao significado semântico em português.',
    sampleQuestion: {
      id: 'demo-word-type-meaning-1',
      kind: 'word-type-meaning',
      format: 'typed',
      type: 'char_to_romaji',
      prompt: 'いえ',
      promptSubtext: 'O que significa esta palavra em português?',
      audioPrompt: 'いえ',
      options: [],
      accepted: ['casa', 'lar', 'a casa'],
      correctAnswer: 'casa',
    },
  },

  // 10. Significado ➔ Montar Palavra (Teclado Virtual)
  {
    kind: 'meaning-tiles-word',
    name: 'Significado ➔ Montar Palavra',
    category: 'tiles',
    categoryLabel: 'Teclado Virtual Sem Dicas',
    format: 'tiles',
    description: 'Exibe o significado em português e o aluno monta a palavra japonesa usando o teclado virtual de Hiragana.',
    pedagogicalValue: 'Treina a produção ativa de vocabulário japonês a partir de um conceito em português.',
    sampleQuestion: {
      id: 'demo-meaning-tiles-1',
      kind: 'meaning-tiles-word',
      format: 'tiles',
      type: 'romaji_to_char',
      prompt: 'azul',
      promptSubtext: 'Monte a palavra correspondente em Hiragana tocando nas teclas:',
      options: ['あ', 'い', 'う', 'え', 'お'],
      accepted: ['あお'],
      correctAnswer: 'あお',
    },
  },

  // 11. Romaji ➔ Montar Palavra (Teclado Virtual)
  {
    kind: 'romaji-tiles-word',
    name: 'Romaji ➔ Montar Palavra',
    category: 'tiles',
    categoryLabel: 'Teclado Virtual Sem Dicas',
    format: 'tiles',
    description: 'Exibe a romanização (ex: "oi") e exige que o aluno monte a palavra kana exata com o teclado.',
    pedagogicalValue: 'Treina a ortografia e junção de caracteres Hiragana respeitando as regras morfológicas.',
    sampleQuestion: {
      id: 'demo-romaji-tiles-word-1',
      kind: 'romaji-tiles-word',
      format: 'tiles',
      type: 'romaji_to_char',
      prompt: 'oi (sobrinho)',
      promptSubtext: 'Monte a palavra em Hiragana tocando nos caracteres:',
      options: ['あ', 'い', 'う', 'え', 'お'],
      accepted: ['おい'],
      correctAnswer: 'おい',
    },
  },
];

export function QuestionSandboxView() {
  const [activeCategory, setActiveCategory] = useState<'all' | QuestionModelMeta['category']>('all');
  const [selectedKind, setSelectedKind] = useState<QuestionKind>('audio-choice-char');

  // Interactive test state
  const [answerHighlight, setAnswerHighlight] = useState<{ value: string; isCorrect: boolean } | null>(null);
  const [interactiveResetSeed, setInteractiveResetSeed] = useState(0);

  const filteredCatalog = useMemo(() => {
    if (activeCategory === 'all') return QUESTION_CATALOG;
    return QUESTION_CATALOG.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  const activeModel = useMemo(() => {
    return QUESTION_CATALOG.find((m) => m.kind === selectedKind) || QUESTION_CATALOG[0];
  }, [selectedKind]);

  function playAudio(text: string) { playJapaneseText(text); }

  function handleTestAnswer(value: string) {
    const isCorrect = isAnswerCorrect(activeModel.sampleQuestion.format, value, activeModel.sampleQuestion.accepted);
    setAnswerHighlight({ value, isCorrect });
  }

  function resetTest() {
    setAnswerHighlight(null);
    setInteractiveResetSeed((prev) => prev + 1);
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* 1. Header do Sandbox */}
      <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white">Catálogo & Sandbox de Exercícios</h3>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#EF4444]/15 text-[#EF4444] font-semibold border border-[#EF4444]/30">
                  {QUESTION_CATALOG.length} Modelos Ativos
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF]">
                Explore e teste interativamente todos os modelos de perguntas suportados no aplicativo
              </p>
            </div>
          </div>

          {/* Filtros de Categoria */}
          <div className="flex items-center gap-1.5 bg-white/[0.03] p-1 rounded-xl border border-white/[0.06] overflow-x-auto">
            <button
              onClick={() => setActiveCategory('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeCategory === 'all'
                  ? 'bg-[#EF4444] text-white shadow-md'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Todos ({QUESTION_CATALOG.length})
            </button>
            <button
              onClick={() => setActiveCategory('audio')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeCategory === 'audio'
                  ? 'bg-[#EF4444] text-white shadow-md'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Áudio Puro (2)
            </button>
            <button
              onClick={() => setActiveCategory('choice')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeCategory === 'choice'
                  ? 'bg-[#EF4444] text-white shadow-md'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Múltipla Escolha (3)
            </button>
            <button
              onClick={() => setActiveCategory('typed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeCategory === 'typed'
                  ? 'bg-[#EF4444] text-white shadow-md'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Digitação (3)
            </button>
            <button
              onClick={() => setActiveCategory('tiles')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                activeCategory === 'tiles'
                  ? 'bg-[#EF4444] text-white shadow-md'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Teclado Virtual (3)
            </button>
            <button onClick={() => setActiveCategory('connections')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${activeCategory === 'connections' ? 'bg-[#EF4444] text-white shadow-md' : 'text-[#9CA3AF] hover:text-white'}`}>Conexões (2)</button>
          </div>
        </div>
      </div>

      {/* 2. Layout em 2 Colunas: Lista de Modelos (Esquerda) + Simulador Interativo (Direita) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna Esquerda: Catálogo (5 colunas) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="text-xs uppercase font-semibold text-[#9CA3AF] px-1 tracking-wider">
            Modelos de Questões ({filteredCatalog.length})
          </div>

          <div className="space-y-2.5 max-h-[720px] overflow-y-auto pr-1">
            {filteredCatalog.map((model) => {
              const isSelected = model.kind === selectedKind;
              return (
                <div
                  key={model.kind}
                  onClick={() => {
                    setSelectedKind(model.kind);
                    resetTest();
                  }}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-[#1c1c24] border-[#EF4444] shadow-[0_0_20px_rgba(239,68,68,0.25)]'
                      : 'bg-[rgba(18,18,24,0.7)] backdrop-blur-md border-white/[0.08] hover:bg-white/[0.04] hover:border-white/[0.16]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-white/[0.05] text-[#9CA3AF]">
                      {model.categoryLabel}
                    </span>
                    <span className="text-[11px] font-mono text-[#6B7280]">#{model.kind}</span>
                  </div>

                  <h4 className="text-sm font-bold text-white mt-2 flex items-center justify-between">
                    <span>{model.name}</span>
                    {isSelected && <ArrowRight className="w-4 h-4 text-[#EF4444]" />}
                  </h4>

                  <p className="text-xs text-[#9CA3AF] mt-1 line-clamp-2 leading-relaxed">
                    {model.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Coluna Direita: Simulador Interativo ao Vivo (7 colunas) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[rgba(18,18,24,0.7)] backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-2xl relative">
            {/* Header do Simulador */}
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <div>
                <span className="text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-md bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#EF4444]">
                  Simulador Interativo
                </span>
                <h3 className="text-lg font-bold text-white mt-1">{activeModel.name}</h3>
                <div className="mt-2"><DifficultyBadge level={QUESTION_DIFFICULTY[activeModel.kind]} kind={activeModel.kind}/></div>
                <p className="text-xs text-[#9CA3AF] mt-0.5">{activeModel.description}</p>
              </div>

              <button
                onClick={resetTest}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-white border border-white/[0.08] transition-colors"
                title="Reiniciar simulador"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reiniciar
              </button>
            </div>

            {/* Banner de Prompt da Questão */}
            {activeModel.format !== 'connections' && (
            <div className="mt-6 p-6 rounded-2xl bg-black/40 border border-white/[0.06] text-center relative overflow-hidden">
              <div className="text-xs font-medium text-[#9CA3AF] mb-1">
                {activeModel.sampleQuestion.promptSubtext}
              </div>

              {/* Se tiver áudio */}
              {activeModel.sampleQuestion.audioPrompt && (
                <div className="my-3 flex items-center justify-center gap-3">
                  <button
                    onClick={() => playAudio(activeModel.sampleQuestion.audioPrompt || '')}
                    className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#EF4444] hover:bg-[#D9383A] text-white text-xs font-semibold shadow-lg shadow-[#EF4444]/30 transition-all hover:scale-105 active:scale-95"
                  >
                    <Volume2 className="w-4 h-4" />
                    Ouvir Pronúncia
                  </button>
                </div>
              )}

              {/* Display do Prompt */}
              <div
                className={`text-white font-bold tracking-tight select-none mt-2 ${
                  /[\u3040-\u309F\u30A0-\u30FF]/.test(activeModel.sampleQuestion.prompt)
                    ? 'font-sans-jp text-5xl sm:text-6xl text-white drop-shadow-[0_4px_16px_rgba(255,255,255,0.15)]'
                    : 'text-2xl sm:text-3xl'
                }`}
              >
                {activeModel.sampleQuestion.prompt}
              </div>
            </div>
            )}

            {/* Área de Resposta Interativa */}
            <div className="mt-6" key={`${activeModel.kind}-${interactiveResetSeed}`}>
              <QuestionAnswer
                question={activeModel.sampleQuestion}
                onAnswer={handleTestAnswer}
                disabled={Boolean(answerHighlight)}
                highlight={answerHighlight}
              />
            </div>

            {/* Resultado do Teste */}
            {answerHighlight && (
              <div
                className={`mt-6 p-4 rounded-2xl border flex items-center justify-between animate-in fade-in duration-200 ${
                  answerHighlight.isCorrect
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-[#EF4444]/15 border-[#EF4444]/30 text-[#EF4444]'
                }`}
              >
                <div className="flex items-center gap-3">
                  {answerHighlight.isCorrect ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="w-5 h-5 shrink-0 text-[#EF4444]" />
                  )}
                  <div>
                    <div className="font-bold text-sm">
                      {answerHighlight.isCorrect ? 'Resposta Correta!' : 'Resposta Incorreta'}
                    </div>
                    <div className="text-xs opacity-90">
                      Gabarito esperado: <span className="font-mono font-bold">{activeModel.sampleQuestion.correctAnswer}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={resetTest}
                  className="px-3.5 py-1.5 rounded-xl bg-white/[0.1] hover:bg-white/[0.2] text-xs font-semibold text-white transition-colors"
                >
                  Tentar Novamente
                </button>
              </div>
            )}

            {/* Detalhes Técnicos & Pedagógicos */}
            <div className="mt-8 pt-6 border-t border-white/[0.08] space-y-4">
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Info className="w-4 h-4 text-[#EF4444]" />
                  Aplicação Pedagógica & Psicometria
                </div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  {activeModel.pedagogicalValue}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-black/30 border border-white/[0.06] font-mono text-[11px] text-[#9CA3AF] space-y-1">
                <div className="text-white font-semibold mb-2 flex items-center gap-1.5 font-sans text-xs">
                  <Code className="w-3.5 h-3.5 text-[#EF4444]" />
                  Parâmetros de Geração do Modelo
                </div>
                <div><span className="text-[#6B7280]">Kind:</span> &quot;{activeModel.kind}&quot;</div>
                <div><span className="text-[#6B7280]">Format:</span> &quot;{activeModel.format}&quot;</div>
                <div><span className="text-[#6B7280]">Opções/Teclas:</span> {JSON.stringify(activeModel.sampleQuestion.options)}</div>
                <div><span className="text-[#6B7280]">Respostas Aceitas:</span> {JSON.stringify(activeModel.sampleQuestion.accepted)}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

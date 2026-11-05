'use client';

import { useState, type ReactNode } from 'react';
import { BookOpen, ChevronLeft, Layers, Lightbulb, Play, Target, Pencil } from 'lucide-react';
import Link from 'next/link';
import { dakutenGroup, type DakutenGroupId } from '@/lib/journey/dakuten';
import './ModuleIntroduction.css';

export function ModuleIntroduction({ title, description, stageSlug, moduleId, characters, groupId, children }: {
  title: string; description?: string | null; stageSlug: string; moduleId: string;
  characters: string[]; groupId?: DakutenGroupId; children: ReactNode;
}) {
  const [started, setStarted] = useState(false);
  const [showModule, setShowModule] = useState(false);
  if (started) return children;
  const group = groupId ? dakutenGroup(groupId) : undefined;
  const concept = moduleId === 'hiragana-vogais' ? {
    title: 'Hiragana', symbol: 'あ', heading: 'O que é o hiragana?',
    explanation: 'O hiragana (ひらがな) é um dos sistemas de escrita do japonês. Seus caracteres representam sons e são usados em palavras japonesas, partículas e terminações de palavras.',
    why: 'Aprender hiragana é um passo essencial para começar a ler e escrever em japonês.',
    topics: ['Conhecer os sons e caracteres do hiragana', 'Aprender a ler e escrever cada linha', 'Descobrir palavras e praticar exercícios'],
  } : moduleId === 'hiragana-dakuten-g' ? {
    title: 'Dakuten e Handakuten', symbol: '゛', heading: 'O que são essas marcas?',
    explanation: 'O dakuten (゛), com dois traços, e o handakuten (゜), com um pequeno círculo, são marcas acrescentadas a certos hiraganas para mudar seus sons. Por exemplo: か (ka) vira が (ga); は (ha) pode virar ば (ba) ou ぱ (pa).',
    why: 'Essas marcas mudam a leitura e o significado das palavras. Nesta etapa, você vai aprender as famílias de sons uma de cada vez.',
    topics: ['Reconhecer as duas marcas', 'Conhecer as linhas G, Z, D, B e P', 'Praticar os novos sons em palavras'],
  } : moduleId === 'hiragana-combinacoes' ? {
    title: 'Combinações', symbol: 'ゃ', heading: 'O que são combinações?',
    explanation: 'Alguns hiraganas podem ser combinados com ゃ, ゅ ou ょ pequenos para formar um único som. Por exemplo, き (ki) com ゃ pequeno forma きゃ (kya).',
    why: 'Reconhecer os caracteres pequenos ajuda a ler corretamente novos sons e palavras em japonês.',
    topics: ['Reconhecer ゃ, ゅ e ょ pequenos', 'Ler os sons formados pelas combinações', 'Praticar as combinações em palavras'],
  } : undefined;
  const showingConcept = !!concept && !showModule;
  const name = group?.title ?? title;
  const explanation = group
    ? `${group.id === 'p' ? 'O handakuten (゜), um pequeno círculo' : 'O dakuten (゛), formado por dois pequenos traços'} muda o som de caracteres que você já conhece. ${group.description}`
    : description || `Neste módulo, você vai conhecer os caracteres de ${name} e praticar sua leitura e escrita.`;
  return <div className="module-intro">
    {concept && showModule ? <button type="button" className="module-intro-back module-intro-back-button" onClick={() => setShowModule(false)}><ChevronLeft size={17}/> Voltar à explicação</button> : <Link className="module-intro-back" href={moduleId === 'hiragana-dakuten' ? `/stage/${stageSlug}?dakuten=1#dakuten-modulo` : `/stage/${stageSlug}/module/${moduleId}`}><ChevronLeft size={17}/> Voltar para a jornada</Link>}
    <header className="module-intro-heading">
      <span><BookOpen size={17}/> {group ? 'Submódulo' : 'Módulo'} — Introdução</span>
      <h1>{showingConcept ? concept.title : name} <em>— Introdução</em></h1>
      <p>{showingConcept ? 'Conheça esta etapa antes de começar.' : 'Conheça o conteúdo antes de começar a praticar.'}</p>
    </header>
    <div className="module-intro-grid">
      <div className="module-intro-column">
        <section className="module-intro-card"><h2><span lang="ja">{showingConcept ? concept.symbol : characters[0] || 'あ'}</span> {showingConcept ? concept.heading : 'O que vamos aprender?'}</h2><p>{showingConcept ? concept.explanation : explanation}</p>{group && !showingConcept && <p className="module-intro-example" lang="ja">{group.base} → {group.kana}</p>}</section>
        <section className="module-intro-card module-intro-why"><Lightbulb size={23}/><div><h2>Por que aprender?</h2><p>{showingConcept ? concept.why : 'Reconhecer esses sons ajuda você a ler e escrever palavras em japonês com mais confiança.'}</p></div></section>
      </div>
      <div className="module-intro-column">
        <section className="module-intro-card"><h2><Layers size={22}/> O que você vai aprender</h2><ul>{showingConcept ? concept.topics.map(topic => <li key={topic}><BookOpen size={19}/>{topic}</li>) : <><li><BookOpen size={19}/> Conhecer os sons deste módulo</li><li><Pencil size={19}/> Aprender os caracteres <span lang="ja">({characters.join('、')})</span></li><li><Layers size={19}/> Praticar leitura e escrita</li><li><Target size={19}/> Fixar o conteúdo com exercícios</li></>}</ul></section>
        <button className="module-intro-start" onClick={() => showingConcept ? setShowModule(true) : setStarted(true)}><Play size={17} fill="currentColor"/> {showingConcept ? 'Continuar' : 'Iniciar módulo'}</button>
      </div>
    </div>
  </div>;
}

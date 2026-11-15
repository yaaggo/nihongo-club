'use client';

import { useMemo, useState } from 'react';
import { KanaKeyboard } from './KanaKeyboard';
import { KANA_ROWS } from './layout';

/** Laboratório do teclado de kana: só para testar o componente isolado, fora das telas do app. */

const PROGRESS = [
  { id: 'a', label: 'Vogais', rows: ['a'], dakuten: false, small: false },
  { id: 'kst', label: 'Até a Linha T', rows: ['a', 'k', 's', 't'], dakuten: false, small: false },
  { id: 'all', label: 'Todas as linhas', rows: KANA_ROWS.map(row => row.id), dakuten: false, small: false },
  { id: 'full', label: 'Completo (゛゜ e 小)', rows: KANA_ROWS.map(row => row.id), dakuten: true, small: true },
] as const;

const PROMPTS = [
  { hint: 'gato · neko', answer: 'ねこ' },
  { hint: 'sakura (flor de cerejeira)', answer: 'さくら' },
  { hint: 'ame (chuva)', answer: 'あめ' },
  { hint: 'gakkou (escola)', answer: 'がっこう' },
  { hint: 'kyou (hoje)', answer: 'きょう' },
  { hint: 'hon (livro)', answer: 'ほん' },
];

export function KanaKeyboardLab() {
  const [value, setValue] = useState('');
  const [progress, setProgress] = useState<(typeof PROGRESS)[number]['id']>('full');
  const [index, setIndex] = useState(0);
  const config = PROGRESS.find(item => item.id === progress)!;
  const learned = useMemo(
    () => KANA_ROWS.filter(row => (config.rows as readonly string[]).includes(row.id)).flatMap(row => row.choices.map(choice => choice.char)),
    [config],
  );
  const prompt = PROMPTS[index];
  const correct = value === prompt.answer;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col gap-4 px-4 pb-6 pt-4 sm:gap-5 sm:pb-10 sm:pt-6">
      <header>
        <p className="text-[13px] tracking-[2px] text-[#9a949a]">テスト</p>
        <h1 className="font-[var(--font-title)] text-[28px] font-bold leading-tight text-[#f0e8e2] sm:text-[30px]">Teclado de kana</h1>
        <p className="mt-1 text-[13px] leading-snug text-[#b8b2b6] max-sm:hidden">
          Laboratório do componente. Passe o mouse nas teclas; clique ou toque para abrir os kanas. No celular, aperte e deslize até o kana.
        </p>
      </header>

      <div className="flex flex-wrap gap-2 text-[12px]">
        <a href="/kana-keyboard-lab/colecao" className="rounded-full bg-[#ef4444] px-3 py-1.5 text-white hover:brightness-110">Coleção de exercícios até a Linha T</a>
        <a href="/kana-keyboard-lab/questoes" className="rounded-full bg-white/[0.06] px-3 py-1.5 text-[#b8b2b6] hover:text-white">Testar por módulo</a>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Progresso simulado">
        {PROGRESS.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => { setProgress(item.id); setValue(''); }}
            className={`rounded-full px-3 py-1.5 text-[12px] transition-colors ${progress === item.id ? 'bg-[#ef4444] text-white' : 'bg-white/[0.06] text-[#b8b2b6] hover:text-white'}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section className="rounded-2xl bg-white/[0.04] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,.08)]">
        <p className="text-[11px] uppercase tracking-[.16em] text-[#9a949a]">Escreva em hiragana</p>
        <p className="mt-1 text-[15px] text-[#e8e8e8]">{prompt.hint}</p>
        <div
          className="mt-3 flex min-h-[64px] items-center rounded-xl px-4 font-[var(--font-sans-jp)] text-[34px] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.1)]"
          style={correct ? { background: 'rgba(34,197,94,.16)', boxShadow: 'inset 0 0 0 1px rgba(74,222,128,.8)' } : undefined}
          aria-live="polite"
        >
          {value || <span className="text-[16px] text-[#6b7280]">toque nas teclas abaixo</span>}
        </div>
        <div className="mt-3 flex items-center justify-between text-[13px]">
          <span className={correct ? 'text-[#86efac]' : 'text-[#6b7280]'}>{correct ? 'Correto' : `Resposta: ${prompt.answer.length} kana`}</span>
          <button
            type="button"
            onClick={() => { setIndex(i => (i + 1) % PROMPTS.length); setValue(''); }}
            className="rounded-lg bg-white/[0.06] px-3 py-1.5 text-[12px] text-[#e8e8e8] hover:bg-white/10"
          >
            Próxima palavra
          </button>
        </div>
      </section>

      {/* Espaço acima do teclado: o leque da primeira fileira sai por cima dele. */}
      <div className="mt-auto pt-16 sm:pt-24">
        <KanaKeyboard value={value} onChange={setValue} learned={learned} dakuten={config.dakuten} small={config.small} maxLength={12} />
      </div>
    </main>
  );
}

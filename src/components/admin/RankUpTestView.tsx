'use client';
import { useState } from 'react';
import { Play, Volume2 } from 'lucide-react';
import { RANKS } from '@/lib/ranking/config';
import { playSfx } from '@/lib/audio/sfx';
import { RankUpCelebration } from '@/components/leaderboard/RankUpCelebration';

/** Teste da tela de subida de elo: escolhe o elo de partida e mostra a evolução exatamente como o aluno veria (com o som). */
export function RankUpTestView() {
  const [from, setFrom] = useState(0);
  const [running, setRunning] = useState<number | null>(null);
  const next = RANKS[from + 1];
  return <section className="rounded-2xl border border-white/10 bg-[#161419]/75 p-6 max-w-2xl" aria-labelledby="rankup-test-title">
    <h2 id="rankup-test-title" className="text-lg font-semibold">Teste da subida de elo</h2>
    <p className="mt-1 text-sm text-[#a6a3aa]">Escolha o elo de partida e veja a evolução para o seguinte, com animação e música, igual à que aparece para o aluno ao subir. Não altera nenhum dado.</p>
    <label className="mt-5 block text-sm text-[#d6d3da]">Elo de partida
      <select value={from} onChange={(event) => setFrom(Number(event.target.value))} className="mt-2 block w-full max-w-sm rounded-xl border border-white/15 bg-[#0f0d12] px-3 py-2.5 text-sm">
        {RANKS.slice(0, -1).map((rank) => <option key={rank.id} value={rank.index}>{rank.tier} {rank.division} — {rank.romanized} {rank.division}</option>)}
      </select>
    </label>
    <p className="mt-3 text-sm text-[#a6a3aa]">{next ? <>Evolução: <b className="text-white">{RANKS[from].romanized} {RANKS[from].division}</b> → <b className="text-white">{next.romanized} {next.division}</b></> : 'Último elo.'}</p>
    <div className="mt-5 flex flex-wrap gap-3">
      <button type="button" disabled={!next} onClick={() => setRunning(from)} className="inline-flex items-center gap-2 rounded-xl bg-[#ef4444] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"><Play size={16}/>Simular subida</button>
      <button type="button" onClick={() => playSfx('rankup', { force: true })} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm text-[#e5e2e8] hover:bg-white/5"><Volume2 size={16}/>Ouvir só a música</button>
    </div>
    {running !== null && <RankUpCelebration path={[RANKS[running], RANKS[running + 1]]} forceSound onClose={() => setRunning(null)}/>}
  </section>;
}

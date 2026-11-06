'use client';
import { useState } from 'react';
import { ChevronsDown, ChevronsUp, Volume2 } from 'lucide-react';
import { RANKS } from '@/lib/ranking/config';
import { playSfx } from '@/lib/audio/sfx';
import { RankDownCelebration } from '@/components/leaderboard/RankDownCelebration';
import { RankUpCelebration } from '@/components/leaderboard/RankUpCelebration';

/** Teste das telas de mudança de elo: escolhe o elo de partida e mostra a subida ou a descida exatamente como o aluno veria (com o som). */
export function RankUpTestView() {
  const [from, setFrom] = useState(1);
  const [running, setRunning] = useState<{ from: number; direction: 'up' | 'down' } | null>(null);
  const next = RANKS[from + 1], previous = RANKS[from - 1];
  const label = (index: number) => `${RANKS[index].romanized} ${RANKS[index].division}`;
  const button = 'inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-40';
  return <section className="rounded-2xl border border-white/10 bg-[#161419]/75 p-6 max-w-2xl" aria-labelledby="rankup-test-title">
    <h2 id="rankup-test-title" className="text-lg font-semibold">Teste de subida e descida de elo</h2>
    <p className="mt-1 text-sm text-[#a6a3aa]">Escolha o elo de partida e veja a evolução para o seguinte ou a queda para o anterior, com animação e música, igual à que aparece para o aluno. Não altera nenhum dado.</p>
    <label className="mt-5 block text-sm text-[#d6d3da]">Elo de partida
      <select value={from} onChange={(event) => setFrom(Number(event.target.value))} className="mt-2 block w-full max-w-sm rounded-xl border border-white/15 bg-[#0f0d12] px-3 py-2.5 text-sm">
        {RANKS.map((rank) => <option key={rank.id} value={rank.index}>{rank.tier} {rank.division} — {rank.romanized} {rank.division}</option>)}
      </select>
    </label>
    <p className="mt-3 text-sm text-[#a6a3aa]">
      {next ? <>Subida: <b className="text-white">{label(from)}</b> → <b className="text-white">{label(from + 1)}</b></> : 'Último elo: sem subida.'}
      <br/>{previous ? <>Descida: <b className="text-white">{label(from)}</b> → <b className="text-white">{label(from - 1)}</b></> : 'Primeiro elo: sem descida.'}
    </p>
    <div className="mt-5 flex flex-wrap gap-3">
      <button type="button" disabled={!next} onClick={() => setRunning({ from, direction: 'up' })} className={`${button} bg-[#ef4444] text-white`}><ChevronsUp size={16}/>Simular subida</button>
      <button type="button" disabled={!previous} onClick={() => setRunning({ from, direction: 'down' })} className={`${button} border border-white/15 bg-[#232a3a] text-[#dfe6f5]`}><ChevronsDown size={16}/>Simular descida</button>
      <button type="button" onClick={() => playSfx('rankup', { force: true })} className={`${button} border border-white/15 text-[#e5e2e8] hover:bg-white/5`}><Volume2 size={16}/>Música da subida</button>
      <button type="button" onClick={() => playSfx('rankdown', { force: true })} className={`${button} border border-white/15 text-[#e5e2e8] hover:bg-white/5`}><Volume2 size={16}/>Música da descida</button>
    </div>
    {running?.direction === 'up' && <RankUpCelebration path={[RANKS[running.from], RANKS[running.from + 1]]} forceSound onClose={() => setRunning(null)}/>}
    {running?.direction === 'down' && <RankDownCelebration path={[RANKS[running.from], RANKS[running.from - 1]]} forceSound onClose={() => setRunning(null)}/>}
  </section>;
}

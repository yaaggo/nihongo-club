'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Swords } from 'lucide-react';

/** Card do início para um duelo em andamento: voltar a ele ou desistir (o adversário vence na hora). */
export function DuelResume({ matchId, opponent }: { matchId: string; opponent: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function giveUp() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/duels', { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ action: 'leave', tab: crypto.randomUUID(), matchId }) });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'Não foi possível desistir agora.');
      router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão.'); setBusy(false); }
  }

  return <div className="dashboard-duel-resume">
    <Link href={`/duels/${matchId}`} className="dashboard-competition-card dashboard-duels-card is-live">
      <Swords/><span><small>Duelo em andamento</small><strong>Voltar ao duelo</strong><em>contra {opponent} <ChevronRight size={13}/></em></span>
    </Link>
    {!confirm
      ? <button type="button" className="dashboard-duel-giveup" onClick={() => setConfirm(true)}>Desistir do duelo</button>
      : <div className="dashboard-duel-confirm" role="alert">
        <span>Desistir dá a vitória a {opponent} agora.</span>
        <button type="button" disabled={busy} onClick={() => void giveUp()}>Sim, desistir</button>
        <button type="button" disabled={busy} onClick={() => setConfirm(false)}>Continuar</button>
        {error && <em>{error}</em>}
      </div>}
  </div>;
}

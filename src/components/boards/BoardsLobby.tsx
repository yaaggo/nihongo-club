'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogIn, PenLine, Plus, Users, X } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { MAX_PEOPLE } from '@/lib/boards/types';
import type { BoardSummary } from '@/lib/boards/service';
import './BoardsLobby.css';

const NOTICES: Record<string, string> = {
  removido: 'O dono do quadro removeu você dessa sala.',
  banned: 'Você foi removido desse quadro e não pode voltar.',
  full: 'Esse quadro está cheio (máximo de 10 pessoas). Tente de novo daqui a pouco.',
  missing: 'Esse quadro foi encerrado.',
  indisponivel: 'Não foi possível abrir esse quadro agora.',
};
const plural = (n: number) => `${n} ${n === 1 ? 'participante' : 'participantes'}`;

export function BoardsLobby({ initial, notice }: { initial: BoardSummary[]; notice?: string }) {
  const router = useRouter();
  const [boards, setBoards] = useState(initial);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/boards', { cache: 'no-store' });
      if (res.ok) setBoards(((await res.json()) as { boards: BoardSummary[] }).boards);
    } catch { /* sem rede: mantém a lista */ }
  }, []);
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, 8000);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [refresh]);
  useEffect(() => { if (creating) inputRef.current?.focus(); }, [creating]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/boards', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
      const data = await res.json().catch(() => ({})) as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error || 'Não foi possível criar o quadro.');
      router.push(`/quadros/${data.id}`);
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível criar o quadro.'); setBusy(false); }
  }

  return <main className="boards-lobby">
    <header className="boards-heading">
      <p lang="ja">デジタル黒板<i aria-hidden="true"/></p>
      <h1>Quadros</h1>
      <p>Salas de quadro ao vivo para desenhar, escrever e praticar junto com outras pessoas. Os desenhos não ficam guardados: salve em PDF o que quiser levar.</p>
    </header>
    {notice && NOTICES[notice] && <p className="boards-notice" role="alert">{NOTICES[notice]}</p>}
    <div className="boards-bar">
      <h2><PenLine size={18} aria-hidden="true"/>Quadros ativos<span>{boards.length}</span></h2>
      <button type="button" className="boards-create" onClick={() => { setCreating(true); setError(''); }}><Plus size={20} aria-hidden="true"/>Criar quadro</button>
    </div>
    {boards.length === 0 ? <div className="boards-empty"><PenLine size={32} aria-hidden="true"/><h3>Nenhum quadro aberto agora</h3><p>Crie o primeiro e convide quem quiser desenhar com você.</p></div>
      : <ul className="boards-list" aria-label="Quadros ativos">
        {boards.map((board) => {
          const shown = board.members.slice(0, 8), extra = board.count - shown.length;
          return <li key={board.id} className="boards-row">
            <Avatar src={board.owner.avatar} name={board.owner.name} size="xl" className="boards-owner"/>
            <div className="boards-info">
              <h3>{board.name}</h3>
              <div className="boards-people" aria-label={board.count ? `Presentes: ${board.members.map((m) => m.name).join(', ')}` : 'Ninguém na sala ainda'}>
                {shown.length ? <>{shown.map((m) => <Avatar key={m.id} src={m.avatar} name={m.name} size="sm" className="boards-mini"/>)}{extra > 0 && <span className="boards-more">+{extra}</span>}</> : <small>Ninguém na sala ainda</small>}
              </div>
            </div>
            <div className="boards-side">
              <span className="boards-count"><Users size={18} aria-hidden="true"/>{plural(board.count)}</span>
              <button type="button" className="boards-enter" disabled={board.full} onClick={() => router.push(`/quadros/${board.id}`)}><LogIn size={18} aria-hidden="true"/>{board.full ? 'Lotado' : 'Entrar'}</button>
            </div>
          </li>;
        })}
      </ul>}

    {creating && <div className="boards-modal" role="dialog" aria-modal="true" aria-labelledby="boards-create-title" onClick={(e) => { if (e.target === e.currentTarget) setCreating(false); }}>
      <form onSubmit={create}>
        <button type="button" className="boards-close" aria-label="Fechar" onClick={() => setCreating(false)}><X size={18} aria-hidden="true"/></button>
        <h2 id="boards-create-title">Novo quadro</h2>
        <p>Você será o dono: pode convidar, silenciar e remover pessoas. Cabem até {MAX_PEOPLE} pessoas.</p>
        <label htmlFor="boards-name">Nome do quadro</label>
        <input ref={inputRef} id="boards-name" value={name} maxLength={40} autoComplete="off" placeholder="Ex.: Hiragana, prática livre" onChange={(e) => setName(e.target.value)} />
        {error && <p className="boards-error" role="alert">{error}</p>}
        <div className="boards-modal-actions">
          <button type="button" onClick={() => setCreating(false)}>Cancelar</button>
          <button type="submit" className="boards-create" disabled={busy || !name.trim()}>{busy ? 'Criando…' : 'Criar e entrar'}</button>
        </div>
      </form>
    </div>}
  </main>;
}

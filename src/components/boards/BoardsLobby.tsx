'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bookmark, ChevronDown, Globe, LogIn, PenLine, PenTool, Plus, Trash2, Users, X } from 'lucide-react';
import { PageHeading } from '@/components/ui/PageHeading';
import { Avatar } from '@/components/ui/Avatar';
import { MAX_PEOPLE, type BoardKind } from '@/lib/boards/types';
import type { BoardSummary, SavedBoardSummary } from '@/lib/boards/service';
import { BOARD_ELEMENTS, elementIndex } from '@/lib/boards/elements';
import './BoardsLobby.css';

/** Quadros salvos por pessoa (o servidor e o banco também garantem). */
const MAX_SAVED = 4;
const NOTICES: Record<string, string> = {
  removido: 'O dono do quadro removeu você dessa sala.',
  banned: 'Você foi removido desse quadro e não pode voltar.',
  full: 'Esse quadro está cheio (máximo de 10 pessoas). Tente de novo daqui a pouco.',
  missing: 'Esse quadro foi encerrado.',
  indisponivel: 'Não foi possível abrir esse quadro agora.',
};
const plural = (n: number) => `${n} ${n === 1 ? 'participante' : 'participantes'}`;
const formatBytes = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`);
function savedAgo(iso: string | null, now: number): string {
  if (!iso) return 'Ainda vazio';
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'Salvo agora';
  if (minutes < 60) return `Salvo há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Salvo há ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Salvo há ${days} ${days === 1 ? 'dia' : 'dias'}`;
}

function People({ members, count }: { members: BoardSummary['members']; count: number }) {
  const shown = members.slice(0, 8), extra = count - shown.length;
  return <div className="boards-people" aria-label={count ? `Presentes: ${members.map((m) => m.name).join(', ')}` : 'Ninguém na sala ainda'}>
    {shown.length ? <>{shown.map((m) => <Avatar key={m.id} src={m.avatar} name={m.name} size="sm" className="boards-mini"/>)}{extra > 0 && <span className="boards-more">+{extra}</span>}</> : <small>Ninguém na sala agora</small>}
  </div>;
}

export function BoardsLobby({ initial, initialMine, notice }: { initial: BoardSummary[]; initialMine: SavedBoardSummary[]; notice?: string }) {
  const router = useRouter();
  const [boards, setBoards] = useState(initial);
  const [mine, setMine] = useState(initialMine);
  const [creating, setCreating] = useState(false);
  // Meus quadros começa fechado: a página dá destaque aos quadros ao vivo; abre ao clicar no título.
  const [mineOpen, setMineOpen] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<BoardKind>('public');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const atLimit = mine.length >= MAX_SAVED;
  // Os quadrados ficam sempre na ordem dos elementos (火 水 風 地): cada quadro mora no lugar do seu elemento e os
  // lugares livres mostram os elementos que ainda não estão em uso.
  const used = new Set(mine.map((b) => elementIndex(b.id)));
  const freeSlots = BOARD_ELEMENTS.map((element, index) => ({ element, index })).filter(({ index }) => !used.has(index)).slice(0, Math.max(0, MAX_SAVED - mine.length));
  const ordered = [...mine].sort((a, b) => elementIndex(a.id) - elementIndex(b.id));
  const slots: ({ board: SavedBoardSummary; index: number } | { board: null; index: number })[] = [
    ...ordered.map((board) => ({ board, index: elementIndex(board.id) })), ...freeSlots.map(({ index }) => ({ board: null, index })),
  ].sort((a, b) => a.index - b.index);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/boards', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { boards: BoardSummary[]; mine: SavedBoardSummary[] };
      setBoards(data.boards); setMine(data.mine); setNow(Date.now());
    } catch { /* sem rede: mantém a lista */ }
  }, []);
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, 8000);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [refresh]);
  useEffect(() => { if (creating) inputRef.current?.focus(); }, [creating]);

  function openCreate(nextKind: BoardKind) { setKind(nextKind === 'saved' && atLimit ? 'public' : nextKind); setCreating(true); setError(''); }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/boards', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, kind }) });
      const data = await res.json().catch(() => ({})) as { id?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error || 'Não foi possível criar o quadro.');
      router.push(`/quadros/${data.id}`);
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível criar o quadro.'); setBusy(false); }
  }

  async function remove(board: SavedBoardSummary) {
    if (!window.confirm(`Excluir o quadro "${board.name}"? O desenho salvo será apagado para sempre.`)) return;
    setListError('');
    try {
      const res = await fetch(`/api/boards/${board.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      setMine((prev) => prev.filter((b) => b.id !== board.id));
    } catch { setListError('Não foi possível excluir o quadro. Tente de novo.'); }
  }

  return <main className="boards-lobby">
    <PageHeading icon={PenTool} kicker="デジタル黒板" title="Quadros" description="Salas de quadro ao vivo para desenhar, escrever e praticar junto com outras pessoas." />
    {notice && NOTICES[notice] && <p className="boards-notice" role="alert">{NOTICES[notice]}</p>}

    <section aria-labelledby="boards-mine-title" className={`boards-mine ${mineOpen ? 'is-open' : ''}`}>
      <div className="boards-bar">
        <h2 id="boards-mine-title">
          <button type="button" className="boards-toggle" aria-expanded={mineOpen} aria-controls="boards-mine-panel" onClick={() => setMineOpen((open) => !open)}>
            <Bookmark size={18} aria-hidden="true"/>Meus quadros<span>{mine.length}/{MAX_SAVED}</span><ChevronDown size={18} className="boards-toggle-chevron" aria-hidden="true"/>
          </button>
        </h2>
        <button type="button" className="boards-create" onClick={() => openCreate('public')}><Plus size={20} aria-hidden="true"/>Criar quadro</button>
      </div>
      {listError && <p className="boards-notice boards-notice-inline" role="alert">{listError}</p>}
      <div id="boards-mine-panel" className="boards-collapse" hidden={!mineOpen}>
      <div className="boards-collapse-inner">
      {mine.length === 0 && <p className="boards-saved-hint">Quadros salvos guardam o desenho para você continuar depois. Você pode ter até {MAX_SAVED}.</p>}
      {/* Os 4 lugares de quadro salvo: cada quadro leva o kanji e a cor do seu elemento; os lugares livres ficam tracejados. */}
      <ul className="boards-saved" aria-label="Meus quadros">
        {slots.map((slot, n) => {
          const element = BOARD_ELEMENTS[slot.index];
          const board = slot.board;
          if (!board) return <li key={`free-${slot.index}-${n}`} className="boards-card is-free" style={{ '--element': element.color } as React.CSSProperties} aria-label="Lugar livre">
            <span className="boards-card-kanji" lang="ja" aria-hidden="true">{element.kanji}</span>
            <span className="boards-card-body"><small>Livre</small></span>
          </li>;
          return <li key={board.id} className="boards-card" style={{ '--element': element.color } as React.CSSProperties}>
            <Link href={`/quadros/${board.id}`} className="boards-card-open" aria-label={`Abrir o quadro ${board.name} (${element.name})`}>
              <span className="boards-card-kanji" lang="ja" aria-hidden="true">{element.kanji}</span>
              <span className="boards-card-body">
                <strong>{board.name}</strong>
                <small>{savedAgo(board.savedAt, now)}{board.bytes > 0 && <> · {formatBytes(board.bytes)}</>}</small>
              </span>
              {board.count > 0 && <span className="boards-card-live"><Users size={13} aria-hidden="true"/>{board.count}</span>}
            </Link>
            <button type="button" className="boards-card-remove" aria-label={`Excluir o quadro ${board.name}`} title="Excluir" onClick={() => void remove(board)}><Trash2 size={15} aria-hidden="true"/></button>
          </li>;
        })}
      </ul>
      </div>
      </div>
    </section>

    <section aria-labelledby="boards-active-title" className="boards-section">
      <div className="boards-bar">
        <h2 id="boards-active-title"><PenLine size={18} aria-hidden="true"/>Quadros ativos<span>{boards.length}</span></h2>
      </div>
      {boards.length === 0 ? <div className="boards-empty"><PenLine size={32} aria-hidden="true"/><h3>Nenhum quadro aberto agora</h3><p>Crie o primeiro e convide quem quiser desenhar com você.</p></div>
        : <ul className="boards-list" aria-label="Quadros ativos">
          {boards.map((board) => <li key={board.id} className="boards-row">
            <Avatar src={board.owner.avatar} name={board.owner.name} size="xl" className="boards-owner"/>
            <div className="boards-info">
              <h3>{board.name}</h3>
              <People members={board.members} count={board.count}/>
            </div>
            <div className="boards-side">
              <span className="boards-count"><Users size={18} aria-hidden="true"/>{plural(board.count)}</span>
              <button type="button" className="boards-enter" disabled={board.full} onClick={() => router.push(`/quadros/${board.id}`)}><LogIn size={18} aria-hidden="true"/>{board.full ? 'Lotado' : 'Entrar'}</button>
            </div>
          </li>)}
        </ul>}
    </section>

    {creating && <div className="boards-modal" role="dialog" aria-modal="true" aria-labelledby="boards-create-title" onClick={(e) => { if (e.target === e.currentTarget) setCreating(false); }}>
      <form onSubmit={create}>
        <button type="button" className="boards-close" aria-label="Fechar" onClick={() => setCreating(false)}><X size={18} aria-hidden="true"/></button>
        <h2 id="boards-create-title">Novo quadro</h2>
        <p>Você será o dono: pode convidar, silenciar e remover pessoas. Cabem até {MAX_PEOPLE} pessoas.</p>
        <label htmlFor="boards-name">Nome do quadro</label>
        <input ref={inputRef} id="boards-name" value={name} maxLength={40} autoComplete="off" placeholder="Ex.: Hiragana, prática livre" onChange={(e) => setName(e.target.value)} />
        <p className="boards-kind-label" id="boards-kind-label">Tipo</p>
        <div className="boards-kinds" role="radiogroup" aria-labelledby="boards-kind-label">
          <button type="button" role="radio" aria-checked={kind === 'public'} className={`boards-kind ${kind === 'public' ? 'is-active' : ''}`} onClick={() => setKind('public')}>
            <Globe size={20} aria-hidden="true"/><strong>Público</strong><small>Aparece em Quadros ativos e some quando fica vazio.</small>
          </button>
          <button type="button" role="radio" aria-checked={kind === 'saved'} disabled={atLimit} className={`boards-kind ${kind === 'saved' ? 'is-active' : ''}`} onClick={() => setKind('saved')}>
            <Bookmark size={20} aria-hidden="true"/><strong>Salvo</strong>
            <small>{atLimit ? `Você já tem ${MAX_SAVED}. Exclua um para criar outro.` : `Guarda o desenho. Entra quem tiver o link. ${mine.length} de ${MAX_SAVED} usados.`}</small>
          </button>
        </div>
        {error && <p className="boards-error" role="alert">{error}</p>}
        <div className="boards-modal-actions">
          <button type="button" onClick={() => setCreating(false)}>Cancelar</button>
          <button type="submit" className="boards-create" disabled={busy || !name.trim()}>{busy ? 'Criando…' : 'Criar e entrar'}</button>
        </div>
      </form>
    </div>}
  </main>;
}

import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { isTeacher } from '@/lib/auth/roles';
import { ArrowRight, BookOpen, ChevronLeft, Clock, Flame, ChevronRight, Layers, Swords, Trophy, Target, ChartNoAxesColumnIncreasing } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { RankEmblem } from './RankEmblem';
import { RankingInfo } from './RankingInfo';
import { classify, RANKS } from '@/lib/ranking/config';
import { BOARD_PAGE_SIZE, type BoardId, type BoardSnapshot } from '@/lib/ranking/boards';
import type { RankingSnapshot } from '@/lib/ranking/service';
import type { SessionUser } from '@/types';
import { PageHeading } from '@/components/ui/PageHeading';
import { formatStudyTime } from '@/lib/profile/study';
import './RankingScreen.css';

const number = (value: number) => value.toLocaleString('pt-BR');
const TABS: { id: BoardId; label: string; icon: ReactNode }[] = [
  { id: 'geral', label: 'Geral', icon: <Trophy aria-hidden="true" /> },
  { id: 'duelo', label: 'Duelo', icon: <Swords aria-hidden="true" /> },
  { id: 'estudos', label: 'Estudos', icon: <BookOpen aria-hidden="true" /> },
  { id: 'tempo', label: 'Tempo', icon: <Clock aria-hidden="true" /> },
];
const COLUMN: Record<BoardId, string> = { geral: 'Pontos', duelo: 'Vitórias', estudos: 'Módulos', tempo: 'Tempo' };
const MIDDLE: Record<BoardId, string> = { geral: 'Rank', duelo: 'Derrotas', estudos: 'Exercícios', tempo: 'Sequência' };
const SUBTITLE: Record<BoardId, string> = {
  geral: 'Classificação por pontos de ranking (RP).',
  duelo: 'Classificação por vitórias em duelos.',
  estudos: 'Classificação por módulos concluídos; empate por exercícios feitos.',
  tempo: 'Classificação por tempo de jogo; empate pela sequência atual.',
};

export const rankingHref = (tab: BoardId, page: number) => {
  const params = new URLSearchParams();
  if (tab !== 'geral') params.set('tab', tab);
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `/leaderboard?${query}` : '/leaderboard';
};

/** Janela de páginas: sempre a primeira e a última, a atual com vizinhas e "…" nos buracos. */
export function pageWindow(page: number, pages: number): (number | '…')[] {
  const keep = [...new Set([1, 2, page - 1, page, page + 1, pages - 1, pages].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  keep.forEach((n, i) => { if (i && n - keep[i - 1] > 1) out.push('…'); out.push(n); });
  return out;
}

interface Row { id: string; position: number; name: string; avatar: string | null; value: number; middle: ReactNode; isSelf: boolean }

export function RankingScreen({ tab, user, global, board, duel, unavailable = false }: {
  tab: BoardId; user: SessionUser; global: RankingSnapshot; board: BoardSnapshot | null;
  duel: { wins: number; losses: number }; unavailable?: boolean;
}) {
  const teacher = isTeacher(user);
  const personal = global.personal;
  const status = classify(personal?.total_rp ?? 0, personal?.education);
  const { current, next } = status;

  // Linhas da tabela, na mesma forma para os três quadros.
  let rows: Row[] = [];
  let total = 0, page = 1;
  if (tab === 'geral') {
    total = global.total; page = global.page;
    rows = global.entries.map((entry) => {
      const { current: rank } = classify(entry.total_rp, entry.education);
      return { id: entry.user_id, position: entry.rank_position ?? 0, name: entry.display_name, avatar: entry.avatar_url, value: entry.total_rp, isSelf: entry.user_id === user.id,
        middle: <div className="rk-elo"><RankEmblem rank={rank} /><span><b lang="ja">{rank.japanese} {rank.division}</b><small>{rank.romanized} {rank.division}</small></span></div> };
    });
  } else if (board) {
    total = board.total; page = board.page;
    rows = board.entries.map((entry) => ({ id: entry.user_id, position: entry.position, name: entry.display_name, avatar: entry.avatar_url, value: entry.value, isSelf: entry.user_id === user.id,
      middle: tab === 'tempo'
        ? <span className="rk-detail" aria-label={`${number(entry.secondary)} ${entry.secondary === 1 ? 'dia' : 'dias'} seguidos`}><Flame aria-hidden="true" className="rk-streak" data-on={entry.secondary > 0 || undefined} />{number(entry.secondary)}</span>
        : <span className="rk-detail">{number(entry.secondary)}</span> }));
  }
  const pages = Math.max(1, Math.ceil(total / BOARD_PAGE_SIZE));
  const myPosition = tab === 'geral' ? personal?.rank_position ?? null : board?.personal?.position ?? null;

  // Composição do RP (mesma conta da antiga tela de Elo).
  const earned = personal?.fixed_earned ?? 0, held = personal?.review_held ?? 0;
  const fixed = Math.max(0, earned - held - (personal?.fixed_locked ?? 0));
  const tables = (personal?.records ?? 0) + (personal?.global_bonus ?? 0);
  const competitive = personal?.competitive ?? 0;
  const sum = fixed + tables + competitive;
  const pct = (n: number) => sum ? Math.round(n / sum * 100) : 0;
  const parts = [
    { label: 'Aprendizado (Fixo)', value: fixed, color: '#ee5666' },
    { label: 'Tabelas (Ranking)', value: tables, color: '#ab70e8' },
    { label: 'Duelos (Competitivo)', value: competitive, color: '#3aa0ff' },
  ];
  let angle = 0;
  const donut = sum ? `conic-gradient(${parts.map((p) => { const from = angle; angle += p.value / sum * 360; return `${p.color} ${from}deg ${angle}deg`; }).join(',')})` : '#34303a';

  const modulesDone = Object.values(personal?.education ?? {}).reduce((a, b) => a + (b ?? 0), 0);
  const played = duel.wins + duel.losses;
  const winRate = played ? Math.round(duel.wins / played * 100) : 0;
  const stats = [
    { icon: <Swords aria-hidden="true" />, label: 'Duelos jogados', value: number(played) },
    { icon: <Trophy aria-hidden="true" />, label: 'Vitórias', value: played ? `${number(duel.wins)} (${winRate}%)` : '0' },
    { icon: <BookOpen aria-hidden="true" />, label: 'Módulos concluídos', value: number(modulesDone) },
    { icon: <ChartNoAxesColumnIncreasing aria-hidden="true" />, label: 'Posição global', value: personal?.rank_position ? `#${number(personal.rank_position)}` : '—' },
  ];

  return <main className="rk">
    <PageHeading icon={Trophy} kicker="ランキング" title="Ranking" description="Veja quem está se destacando no NihongoClimb!" />
    {unavailable && <div role="alert" className="rk-notice">O ranking está temporariamente indisponível. Seu progresso continua salvo. Tente atualizar a página em instantes.</div>}

    <div className="rk-layout">
      <section className="rk-panel rk-table-panel" aria-label="Classificação">
        <nav className="rk-tabs" aria-label="Tipo de classificação">
          {TABS.map((t) => <Link key={t.id} href={rankingHref(t.id, 1)} className="rk-tab" aria-current={t.id === tab ? 'page' : undefined}>{t.icon}{t.label}</Link>)}
        </nav>
        <p className="rk-tab-note">{SUBTITLE[tab]}</p>
        <div className="rk-table-wrap">
          <table className="rk-table">
            <thead><tr><th scope="col">#</th><th scope="col">Usuário</th><th scope="col">{MIDDLE[tab]}</th><th scope="col">{COLUMN[tab]}</th></tr></thead>
            <tbody>{rows.map((row) => <tr key={row.id} data-podium={row.position <= 3 ? row.position : undefined} data-self={row.isSelf || undefined}>
              <td><span className="rk-place">{row.position <= 3
                /* eslint-disable-next-line @next/next/no-img-element */
                ? <img src={`/images/ranks/medal-${row.position}.webp`} alt={`${row.position}º lugar`} width={52} height={40} />
                : <b>{row.position}</b>}</span></td>
              <td><Link href={`/profile/${row.id}`} className="rk-player"><Avatar src={row.avatar} name={row.name} /><span>{row.name}{row.isSelf && <small>Você</small>}</span></Link></td>
              <td>{row.middle}</td>
              <td className="rk-value"><strong>{tab === 'tempo' ? formatStudyTime(row.value) : number(row.value)}</strong>{tab === 'geral' && <small>RP</small>}</td>
            </tr>)}</tbody>
          </table>
          {!rows.length && <div className="rk-empty"><Trophy aria-hidden="true" />
            <h2>{total ? 'Nenhum jogador nesta página' : 'A jornada começa aqui'}</h2>
            <p>{total ? 'Volte à primeira página para ver a classificação.' : teacher ? 'Ainda não há alunos classificados neste quadro.' : tab === 'duelo' ? 'Vença duelos para aparecer entre os destaques.' : tab === 'estudos' ? 'Conclua módulos para aparecer entre os destaques.' : tab === 'tempo' ? 'Estude pelo menos um minuto para aparecer entre os destaques.' : 'Conclua atividades para conquistar RP e aparecer entre os destaques.'}</p>
            <Link href={total ? rankingHref(tab, 1) : tab === 'duelo' ? '/duels' : '/stage/hiragana'}>{total ? 'Ver classificação' : tab === 'duelo' ? 'Ir para os duelos' : 'Continuar aprendendo'}<ArrowRight size={16} /></Link>
          </div>}
        </div>
        <footer className="rk-pagination">
          <span>{number(total)} {total === 1 ? 'jogador' : 'jogadores'}</span>
          <nav aria-label="Páginas do ranking">
            {page > 1 ? <Link href={rankingHref(tab, page - 1)} aria-label="Página anterior"><ChevronLeft aria-hidden="true" /></Link> : <span className="is-off"><ChevronLeft aria-hidden="true" /></span>}
            {pageWindow(page, pages).map((n, i) => n === '…' ? <span key={`gap${i}`} className="rk-gap">…</span>
              : <Link key={n} href={rankingHref(tab, n)} aria-current={n === page ? 'page' : undefined} aria-label={`Página ${n}`}>{n}</Link>)}
            {page < pages ? <Link href={rankingHref(tab, page + 1)} aria-label="Próxima página"><ChevronRight aria-hidden="true" /></Link> : <span className="is-off"><ChevronRight aria-hidden="true" /></span>}
          </nav>
        </footer>
      </section>

      <div className="rk-side">
        {!teacher && <>
        <section className="rk-panel rk-me" style={{ '--rank-color': current.color } as CSSProperties} aria-label="Sua classificação">
          <div className="rk-me-who">
            <Avatar src={user.avatar_url} name={user.display_name} size="lg" className="rk-me-avatar" />
            <div><h2>Sua classificação</h2><strong>{myPosition ? `#${number(myPosition)}` : '—'}</strong><small>{TABS.find((t) => t.id === tab)?.label} · {number(personal?.total_rp ?? 0)} RP</small></div>
          </div>
          <div className="rk-me-elo">
            <RankEmblem rank={current} />
            <div className="rk-me-progress">
              <b lang="ja">{current.japanese} {current.division}</b><small>{current.romanized} {current.division}</small>
              <span className="rk-bar" role="progressbar" aria-label="Progresso para o próximo rank" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(status.progress)}><span style={{ width: `${status.progress}%` }} /></span>
              <p>{next ? status.remaining > 0 ? <>Faltam <strong>{number(status.remaining)} RP</strong> para {next.romanized} {next.division}</> : <>Pontuação alcançada para {next.romanized} {next.division}</> : 'Você alcançou o maior rank!'}</p>
              {status.pending.length > 0 && <RankingInfo current={current} pending={status.pending} objectives label={`Ver objetivos (${status.pending.length})`} />}
            </div>
          </div>
        </section>

        <div className="rk-pair">
          <section className="rk-panel rk-comp" aria-label="Composição do seu RP">
            <h2><Layers aria-hidden="true" />Composição do seu RP</h2><p className="rk-sub">De onde vêm os seus pontos.</p>
            <div className="rk-comp-body">
              <div className="rk-donut" role="img" aria-label={`${number(personal?.total_rp ?? 0)} RP totais`} style={{ background: donut }}><span><strong>{number(personal?.total_rp ?? 0)}</strong><small>RP</small></span></div>
              <dl>{parts.map((p) => <div key={p.label}><dt><i style={{ background: p.color }} />{p.label}</dt><dd>{number(p.value)} RP<small>{pct(p.value)}%</small></dd></div>)}</dl>
            </div>
          </section>
          <section className="rk-panel rk-stats" aria-label="Suas estatísticas">
            <h2><ChartNoAxesColumnIncreasing aria-hidden="true" />Suas estatísticas</h2>
            <dl>{stats.map((s) => <div key={s.label}>{s.icon}<dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>
          </section>
        </div>

        <section className="rk-panel rk-earn" aria-label="Ganhe RP">
          <div><h2>Ganhe RP</h2><p>Estude e conclua módulos para subir no ranking!</p></div>
          <Link href="/stage/hiragana">Estudar<ArrowRight size={18} aria-hidden="true" /></Link>
        </section>
        </>}

        <section className="rk-panel rk-scale" aria-label="Escala de ranks">
          <div className="rk-scale-head"><div><h2><Target aria-hidden="true" />Escala de ranks</h2><p className="rk-sub">Conheça todos os elos e suas divisões.</p></div><RankingInfo current={current} pending={status.pending} /></div>
          <div className="rk-tiers">{RANKS.filter((rank) => rank.division === 'I').map((rank) => <div key={rank.id} data-current={!teacher && rank.tier === current.tier || undefined}><RankEmblem rank={rank} /><span lang="ja">{rank.japanese}</span><small style={{ color: rank.color }}>{rank.romanized}</small></div>)}</div>
        </section>
      </div>
    </div>
  </main>;
}

import Link from 'next/link';
import { Crown, Layers3, TrendingUp, UserRound, Trophy, ArrowRight, Flag } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { RankEmblem } from './RankEmblem';
import { RankingInfo } from './RankingInfo';
import { classify, RANKS } from '@/lib/ranking/config';
import type { RankingSnapshot } from '@/lib/ranking/service';
import type { SessionUser } from '@/types';
import './GlobalRanking.css';

const number = (value: number) => value.toLocaleString('pt-BR');
export function GlobalRanking({ snapshot, user, unavailable = false }: { snapshot: RankingSnapshot; user: SessionUser; unavailable?: boolean }) {
  const personal = snapshot.personal;
  const status = classify(personal?.total_rp ?? 0, personal?.education);
  const { current, next } = status;
  const previous = RANKS[current.index - 1] ?? null;
  const progression = [
    { rank: previous, state: 'previous', label: previous ? 'Anterior' : 'O começo', points: previous?.minimum ?? 0 },
    { rank: current, state: 'current', label: 'Seu rank', points: personal?.total_rp ?? 0 },
    { rank: next, state: 'next', label: next ? 'Próximo' : 'Conquista máxima', points: next?.minimum ?? personal?.total_rp ?? 0 },
  ];
  const pages = Math.max(1, Math.ceil(snapshot.total / 10));

  return <main className="global-ranking">
    <header className="ranking-heading"><p lang="ja">ランキング</p><h1>Ranking<span /></h1><p>Veja quem está se destacando no Nihongo Club!</p></header>
    {unavailable && <div role="alert" className="ranking-notice">O ranking está temporariamente indisponível. Seu progresso continua salvo. Tente atualizar a página em instantes.</div>}
    <div className="ranking-layout">
      <section className="ranking-glass ranking-table-panel" aria-label="Classificação global">
        <div className="ranking-table-content">
        <table className="global-ranking-table">
          <thead><tr><th scope="col">#</th><th scope="col">Usuário</th><th scope="col">Rank</th><th scope="col">Pontos</th></tr></thead>
          <tbody>{snapshot.entries.map((entry) => {
            const { current: rank } = classify(entry.total_rp, entry.education);
            return <tr key={entry.user_id} data-podium={(entry.rank_position ?? 99) <= 3 ? entry.rank_position : undefined} data-self={entry.user_id === user.id || undefined}>
              <td><span className="ranking-place">{(entry.rank_position ?? 99) <= 3 && <Crown size={21}/>}<b>{entry.rank_position}</b></span></td>
              <td><Link href={`/profile/${entry.user_id}`} className="ranking-player"><Avatar src={entry.avatar_url} name={entry.display_name} /><span>{entry.display_name}{entry.user_id === user.id && <small>Você</small>}</span></Link></td>
              <td><div className="ranking-rank"><RankEmblem rank={rank}/><span><span lang="ja">{rank.japanese} {rank.division}</span><small>{rank.romanized} {rank.division}</small></span></div></td>
              <td className="ranking-points"><strong>{number(entry.total_rp)}</strong><small>RP</small></td>
            </tr>;
          })}</tbody>
        </table>
        {!snapshot.entries.length && <div className="ranking-empty"><Trophy/><h2>{snapshot.total ? 'Nenhum jogador nesta página' : 'A jornada começa aqui'}</h2><p>{snapshot.total ? 'Volte à primeira página para ver a classificação.' : 'Conclua atividades para conquistar RP e aparecer entre os destaques.'}</p><Link href={snapshot.total ? '/leaderboard' : '/stage/hiragana'}>{snapshot.total ? 'Ver classificação' : 'Continuar aprendendo'}<ArrowRight size={16}/></Link></div>}
        </div>
        <footer className="ranking-pagination"><span>{number(snapshot.total)} {snapshot.total === 1 ? 'jogador' : 'jogadores'}<i/>Página {number(snapshot.page)} de {number(pages)}</span><nav aria-label="Páginas do ranking">
          {snapshot.page > 1 && <Link href={`/leaderboard?page=${snapshot.page - 1}`} aria-label="Página anterior">Anterior</Link>}
          {snapshot.page < pages && <Link href={`/leaderboard?page=${snapshot.page + 1}`} aria-label="Próxima página">Próxima <ArrowRight size={14}/></Link>}
        </nav></footer>
      </section>
      <aside className="ranking-sidebar">
        <section className="ranking-glass ranking-personal"><h2><UserRound/>Sua posição</h2>
          <div className="ranking-personal-body"><div className="ranking-personal-info"><strong className="ranking-personal-place">{personal?.rank_position ? `#${personal.rank_position}` : '—'}</strong><div className="ranking-player"><Avatar src={user.avatar_url} name={user.display_name} size="lg"/><span>{user.display_name}<small>{number(personal?.total_rp ?? 0)} pontos</small></span></div></div>
            <div className="ranking-personal-emblem"><RankEmblem rank={current}/><strong lang="ja">{current.japanese} {current.division}</strong><span>{current.romanized} {current.division}</span></div>
          </div>
          {!personal?.rank_position && <p className="ranking-personal-summary">Conclua uma atividade para ganhar seu primeiro RP e entrar na classificação global.</p>}
        </section>
        <section className="ranking-glass ranking-evolution"><h2><TrendingUp/>Evolução do seu rank</h2>
          <div className="ranking-progression" style={{ '--rank-color': current.color } as React.CSSProperties}>
            <div className="ranking-progression-link ranking-progression-link-past"/><div className="ranking-progression-link ranking-progression-link-next"/>
            {progression.map(({ rank, state, label, points }) => <div className="ranking-progression-step" role="group" aria-label={label} key={state} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="ranking-step-label">{label}</span>
              <div className="ranking-step-emblem">{rank ? <RankEmblem rank={rank}/> : <span className="ranking-edge-emblem">{state === 'previous' ? <Flag/> : <Trophy/>}</span>}</div>
              <strong lang={rank ? 'ja' : undefined}>{rank ? `${rank.japanese} ${rank.division}` : state === 'previous' ? 'Sua jornada' : 'Topo alcançado'}</strong>
              <span className="ranking-step-dot"/>
              <span className="ranking-step-points">{number(points)} <small>RP</small></span>
            </div>)}
            <div className="ranking-progress-track" role="progressbar" aria-label="Progresso para o próximo rank" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(status.progress)}><span style={{ width: `${status.progress}%` }}/></div>
          </div>
          <div className="ranking-next"><p>{next ? status.remaining > 0 ? <>Mais <strong>{number(status.remaining)} RP</strong> para <span>{next.romanized} {next.division}</span></> : <>Pontuação alcançada para <span>{next.romanized} {next.division}</span></> : 'Você alcançou o maior rank!'}</p>
            {status.pending.length > 0 && <RankingInfo current={current} pending={status.pending} objectives label={`Ver objetivos (${status.pending.length})`}/>}</div>
        </section>
        <section className="ranking-glass ranking-scale"><div className="ranking-scale-heading"><h2><Layers3/>Escala de ranks</h2><RankingInfo current={current} pending={status.pending}/></div><div className="ranking-tiers">{RANKS.filter((rank) => rank.division === 'I').map((rank) => <div key={rank.id}><RankEmblem rank={rank}/><span lang="ja">{rank.japanese}</span><small style={{ color: rank.color }}>{rank.romanized}</small></div>)}</div>
        </section>
      </aside>
    </div>
  </main>;
}

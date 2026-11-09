import Link from 'next/link';
import { ArrowLeft, ArrowRight, CaseSensitive, Check, ChevronLeft, ChevronRight, Clock3, ListFilter, ScanEye, ShieldCheck, Trophy } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { PageHeading } from '@/components/ui/PageHeading';
import { ToriiGateIcon } from '@/components/ui/icons/ToriiGateIcon';
import type { LeaderboardRow } from './LeaderboardTable';
import { pageWindow } from './RankingScreen';
import './RankingScreen.css';
import './ModuleRanking.css';

export type ModuleRankingKind = 'timed' | 'recognition' | 'romaji' | 'word' | 'final';

export interface ModuleRankingOption {
  id: string;
  title: string;
  href: string;
  timed: boolean;
  selected: boolean;
  kind?: ModuleRankingKind;
}

export interface ModuleRankingProps {
  moduleTitle: string;
  stageTitle: string;
  journeyHref: string;
  playHref?: string;
  title: string;
  options: ModuleRankingOption[];
  rows: LeaderboardRow[];
  currentUserId: string;
  timed: boolean;
  page: number;
  pageHref: string;
  reward?: number;
  rewardsEnabled?: boolean;
}

function getOptionKind(option: ModuleRankingOption): ModuleRankingKind {
  if (option.kind) return option.kind;
  if (option.timed) return 'timed';
  const t = option.title.toLowerCase();
  if (t.includes('palavra')) return 'word';
  if (t.includes('romaji')) return 'romaji';
  if (t.includes('desafio') || t.includes('final') || t.includes('cume')) return 'final';
  if (t.includes('reconhecimento') || t.includes('caractere')) return 'recognition';
  return 'timed';
}

function renderOptionIcon(option: ModuleRankingOption) {
  const kind = getOptionKind(option);
  switch (kind) {
    case 'word':
      return <span className="font-serif-jp text-[15px] font-bold leading-none select-none text-current" lang="ja" aria-hidden="true">語</span>;
    case 'romaji':
      return <CaseSensitive size={18} strokeWidth={2.2} aria-hidden="true" />;
    case 'final':
      return <ToriiGateIcon size={18} aria-hidden="true" />;
    case 'recognition':
      return <ScanEye size={18} strokeWidth={2} aria-hidden="true" />;
    case 'timed':
    default:
      return option.timed ? <Clock3 size={17} aria-hidden="true" /> : <Trophy size={17} aria-hidden="true" />;
  }
}

/** Ranking de uma atividade do módulo: mesmo cabeçalho, contêiner e tabela do ranking geral. */
export function ModuleRanking({
  moduleTitle,
  stageTitle,
  journeyHref,
  playHref,
  title,
  options,
  rows,
  currentUserId,
  timed,
  page,
  pageHref,
}: ModuleRankingProps) {
  const pages = Math.max(1, Math.ceil(rows.length / 10));
  const activePage = Math.min(page, pages);
  const visible = rows.slice((activePage - 1) * 10, activePage * 10);
  const participants = new Set(rows.map((row) => row.userId)).size;
  const pageLink = (value: number) => `${pageHref}${pageHref.includes('?') ? '&' : '?'}page=${value}`;

  return (
    <main className="rk mrk">
      <PageHeading icon={Trophy} kicker="ランキング" title="Ranking" description={`${stageTitle} · ${moduleTitle}`}>
        <Link href={journeyHref} className="mrk-back"><ArrowLeft aria-hidden="true" />Voltar à jornada</Link>
      </PageHeading>
      <div className="rk-layout mrk-layout">
        <section className="rk-panel rk-table-panel" aria-label={`Classificação de ${title}`}>
          <div className="mrk-table-head">
            <div><span>{moduleTitle}</span><h2>{title}</h2></div>
            <span className="mrk-rule">{timed ? <Clock3 aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}{timed ? '60 segundos' : '100% de acertos'}</span>
          </div>
          <div className="rk-table-wrap">
            <table className="rk-table mrk-table">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Usuário</th>
                  <th scope="col">{timed ? 'Acertos' : 'Tempo'}</th>
                  <th scope="col">{timed ? 'Tempo' : 'Precisão'}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.userId} data-podium={row.rankPosition <= 3 ? row.rankPosition : undefined} data-self={row.userId === currentUserId || undefined}>
                    <td><span className="rk-place">{row.rankPosition <= 3
                      /* eslint-disable-next-line @next/next/no-img-element */
                      ? <img src={`/images/ranks/medal-${row.rankPosition}.webp`} alt={`${row.rankPosition}º lugar`} width={52} height={40} />
                      : <b>{row.rankPosition}</b>}</span></td>
                    <td>
                      <Link href={`/profile/${row.userId}`} className="rk-player">
                        <Avatar src={row.avatarUrl} name={row.displayName} />
                        <span>{row.displayName}<small>{row.userId === currentUserId ? 'Você' : `@${row.username}`}</small></span>
                      </Link>
                    </td>
                    <td><strong className="mrk-main">{row.primaryValue}</strong></td>
                    <td className="rk-value">{timed ? <span>{row.secondaryValue}</span> : <span className="mrk-ok"><Check aria-hidden="true" />100%</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visible.length && (
              <div className="rk-empty">
                <Trophy aria-hidden="true" />
                <h2>A primeira marca pode ser sua</h2>
                <p>Conclua esta atividade para entrar na classificação.</p>
                {playHref && <Link href={playHref}>Registrar resultado<ArrowRight size={16} /></Link>}
              </div>
            )}
          </div>
          <footer className="rk-pagination">
            <span>{participants} {participants === 1 ? 'jogador' : 'jogadores'}</span>
            <nav aria-label="Páginas do ranking do módulo">
              {activePage > 1 ? <Link href={pageLink(activePage - 1)} aria-label="Página anterior"><ChevronLeft aria-hidden="true" /></Link> : <span className="is-off"><ChevronLeft aria-hidden="true" /></span>}
              {pageWindow(activePage, pages).map((n, i) => n === '…' ? <span key={`gap${i}`} className="rk-gap">…</span>
                : <Link key={n} href={pageLink(n)} aria-current={n === activePage ? 'page' : undefined} aria-label={`Página ${n}`}>{n}</Link>)}
              {activePage < pages ? <Link href={pageLink(activePage + 1)} aria-label="Próxima página"><ChevronRight aria-hidden="true" /></Link> : <span className="is-off"><ChevronRight aria-hidden="true" /></span>}
            </nav>
          </footer>
        </section>
        <aside className="mrk-side">
          <section className="rk-panel mrk-selector">
            <h2><ListFilter aria-hidden="true" />Escolha o ranking</h2>
            <p className="rk-sub">Compare seus resultados em cada atividade.</p>
            <nav aria-label="Rankings do módulo">
              {options.map((option) => (
                <Link key={option.id} href={option.href} aria-current={option.selected ? 'page' : undefined}>
                  <span className="mrk-option-icon">{renderOptionIcon(option)}</span>
                  <span>
                    <strong>{option.title}</strong>
                    <small>{option.timed ? 'Mais acertos em 60 segundos' : 'Menor tempo · sem erros'}</small>
                  </span>
                  <ArrowRight aria-hidden="true" />
                </Link>
              ))}
            </nav>
          </section>
        </aside>
      </div>
    </main>
  );
}

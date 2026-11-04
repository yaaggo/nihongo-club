import Link from 'next/link';
import { ArrowLeft, ArrowRight, CaseSensitive, Check, Clock3, Crown, ListFilter, ScanEye, ShieldCheck, Trophy } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { ToriiGateIcon } from '@/components/ui/icons/ToriiGateIcon';
import type { LeaderboardRow } from './LeaderboardTable';
import './GlobalRanking.css';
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
    <main className="global-ranking module-ranking">
      <header className="ranking-heading module-ranking-heading">
        <Link href={journeyHref}><ArrowLeft size={15}/>Voltar à jornada</Link>
        <h1>Ranking<span/></h1><p>{stageTitle} <span>·</span> {moduleTitle}</p>
      </header>
      <div className="ranking-layout module-ranking-layout">
        <section className="ranking-glass ranking-table-panel" aria-label={`Classificação de ${title}`}>
          <div className="module-table-heading">
            <div>
              <span className="module-ranking-eyebrow">{moduleTitle}</span>
              <h2>{title}</h2>
            </div>
            <span>{timed ? <Clock3/> : <ShieldCheck/>}{timed ? '60 segundos' : '100% de acertos'}</span>
          </div>
          <div className="ranking-table-content">
            <table className="global-ranking-table module-ranking-table">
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
                    <td><span className="ranking-place">{row.rankPosition <= 3 && <Crown size={21}/>}<b>{row.rankPosition}</b></span></td>
                    <td>
                      <Link href={`/profile/${row.userId}`} className="ranking-player">
                        <Avatar src={row.avatarUrl} name={row.displayName}/>
                        <span>{row.displayName}<small>{row.userId === currentUserId ? 'Você' : `@${row.username}`}</small></span>
                      </Link>
                    </td>
                    <td className="module-result"><strong>{row.primaryValue}</strong></td>
                    <td className="ranking-points"><span>{timed ? row.secondaryValue : <><Check size={13}/>100%</>}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visible.length && (
              <div className="ranking-empty">
                <Trophy/>
                <h2>A primeira marca pode ser sua</h2>
                <p>Conclua esta atividade para entrar na classificação.</p>
                {playHref && <Link href={playHref}>Registrar resultado<ArrowRight size={16}/></Link>}
              </div>
            )}
          </div>
          <footer className="ranking-pagination">
            <span>{participants} {participants === 1 ? 'jogador' : 'jogadores'}<i/>Página {activePage} de {pages}</span>
            <nav aria-label="Páginas do ranking do módulo">
              {activePage > 1 && <Link href={pageLink(activePage - 1)}>Anterior</Link>}
              {activePage < pages && <Link href={pageLink(activePage + 1)}>Próxima<ArrowRight size={14}/></Link>}
            </nav>
          </footer>
        </section>
        <aside className="module-ranking-sidebar">
          <section className="ranking-glass module-ranking-selector">
            <h2><ListFilter/>Escolha o ranking</h2>
            <p>Compare seus resultados em cada atividade.</p>
            <nav aria-label="Rankings do módulo">
              {options.map((option) => (
                <Link key={option.id} href={option.href} aria-current={option.selected ? 'page' : undefined}>
                  <span className="module-option-icon">{renderOptionIcon(option)}</span>
                  <span>
                    <strong>{option.title}</strong>
                    <small>{option.timed ? 'Mais acertos em 60 segundos' : 'Menor tempo · sem erros'}</small>
                  </span>
                  <ArrowRight/>
                </Link>
              ))}
            </nav>
          </section>
        </aside>
      </div>
    </main>
  );
}

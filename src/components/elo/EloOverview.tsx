import Link from 'next/link';
import { BookOpen, Trophy, Swords, ChartNoAxesColumnIncreasing, RotateCw, Clock3, Play, LockKeyhole, Target, CircleCheck, Circle, Layers3 } from 'lucide-react';
import type { LearningContent } from '@/lib/content/repository';
import type { SessionUser } from '@/types';
import type { EloState } from '@/lib/reviews/service';
import { hoursUntilReview, sortReviews } from '@/lib/reviews/config';
import { classify } from '@/lib/ranking/config';
import { Navbar } from '@/components/ui/Navbar';
import { RankEmblem } from '@/components/leaderboard/RankEmblem';
import { ReviewRefresh } from '@/components/elo/ReviewRefresh';
import './EloOverview.css';

const number=(n:number)=>n.toLocaleString('pt-BR');
export function EloOverview({user,state,content,wins=0}:{user:SessionUser;state:EloState;content:LearningContent;wins?:number}) {
  const personal=state.personal;
  const now=Date.parse(state.as_of);
  const {current,next,progress,remaining,pending}=classify(personal?.total_rp??0,personal?.education);
  const earned=personal?.fixed_earned??0,held=personal?.review_held??0;
  const fixed=Math.max(0,earned-held-(personal?.fixed_locked??0));
  const tables=(personal?.records??0)+(personal?.global_bonus??0),competitive=personal?.competitive??0,total=personal?.total_rp??0;
  const completed=new Set(state.completed_module_ids);
  const completedCount=content.MODULES.filter((m)=>completed.has(m.id)).length;
  const modules=[...content.MODULES].sort((a,b)=>(content.STAGES.find((s)=>s.id===a.stage_id)?.order_index??0)-(content.STAGES.find((s)=>s.id===b.stage_id)?.order_index??0)||a.order_index-b.order_index);
  const objectives=[...modules.filter((m)=>completed.has(m.id)).slice(-2),...modules.filter((m)=>!completed.has(m.id)).slice(0,Math.max(1,3-Math.min(completedCount,2)))];
  const reviews=sortReviews(state.reviews,now),dueCount=reviews.filter((r)=>Date.parse(r.due_at)<=now).length;
  const nextDue=state.reviews.filter((r)=>Date.parse(r.due_at)>now).map((r)=>r.due_at).sort()[0]??null;
  return <div className="elo-page"><Navbar user={user}/><ReviewRefresh dueAt={nextDue}/>
    <main className="elo-main">
      <header className="elo-heading"><p lang="ja">ランク <span/></p><h1>Seu Elo</h1><p>Acompanhe seu rank, pontos e revisões pendentes.</p></header>
      <div className="elo-layout">
        <div className="elo-primary">
          <section className="elo-hero elo-panel" style={{'--elo-color':current.color} as React.CSSProperties}>
            <div className="elo-hero-rank"><RankEmblem rank={current}/><div><h2>{current.romanized} {current.division}</h2><span lang="ja">{current.japanese}</span><p>RP Total: <strong>{number(total)}</strong></p></div></div>
            <div className="elo-hero-progress"><p>{next?`Progresso para ${next.romanized} ${next.division}`:'Maior elo alcançado'}</p><div><span className="elo-progress-track" role="progressbar" aria-label="Progresso do elo" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}><span style={{width:`${progress}%`}}/></span><strong>{Math.round(progress)}%</strong></div><small>{next?remaining>0?`Faltam ${number(remaining)} RP`:'Pontuação alcançada · conclua os objetivos abaixo':'Sua jornada continua nos próximos desafios'}</small></div>
          </section>
          <section className="elo-status-section" aria-label="Seu status"><h2>Seu Status</h2><div className="elo-status-grid">
            <div className="elo-panel elo-stat"><span><BookOpen/></span><div><small>Módulos concluídos</small><strong>{completedCount} <em>/ {content.MODULES.length}</em></strong></div></div>
            <div className="elo-panel elo-stat"><span><Trophy/></span><div><small>Recordes mantidos</small><strong>{state.owned_records}</strong></div></div>
            <div className="elo-panel elo-stat"><span><Swords/></span><div><small>Duelos vencidos</small><strong>{number(wins)}</strong></div></div>
            <Link href="/leaderboard" className="elo-panel elo-stat"><span><ChartNoAxesColumnIncreasing/></span><div><small>Posição global</small><strong>{personal?.rank_position?`#${personal.rank_position}`:'—'}</strong></div></Link>
          </div></section>
          <section className="elo-panel elo-reviews"><header><h2><RotateCw/>Revisões de Memorização{dueCount>0&&<strong className="elo-review-count">{dueCount} {dueCount===1?'pendente':'pendentes'}</strong>}</h2><span>Mantenha seus conhecimentos em dia e recupere seus pontos.</span></header>
            <div className="elo-review-list" role="region" aria-label="Lista de revisões" tabIndex={0}>{reviews.map((review)=>{
              const moduleItem=content.MODULES.find((m)=>m.id===review.module_id),stage=content.STAGES.find((s)=>s.id===moduleItem?.stage_id);
              const due=Date.parse(review.due_at)<=now;
              const first=content.CHARACTERS.find((c)=>c.module_id===moduleItem?.id)?.japanese_character??'学';
              return <article key={review.module_id} className="elo-review-row" data-due={due||undefined}>
                <span className="elo-module-symbol" lang="ja">{first}</span><div className="elo-review-description"><h3>{stage?.title} — {moduleItem?.title??review.module_id}</h3><p>{due?review.full_required?'Teste completo · requer 100% de acertos':'Revisão simplificada · requer 80% de acertos':`Próxima revisão em ${hoursUntilReview(review.due_at,now)} horas`}</p>{review.held_rp>0&&<small>{review.held_rp} RP suspensos até a aprovação</small>}</div>
                <span className="elo-review-time"><Clock3 size={16}/>{due?'Disponível':`Em ${hoursUntilReview(review.due_at,now)}h`}</span>
                {due?<Link className="elo-review-action" href={`/elo/review/${encodeURIComponent(review.module_id)}`}><Play size={15}/>{review.full_required?'Teste completo':'Revisar'}</Link>:<button className="elo-review-action" disabled><LockKeyhole size={14}/>Revisar</button>}
              </article>;
            })}</div>
            {!state.reviews.length&&<div className="elo-empty"><BookOpen/><h3>Sua primeira revisão começa com uma conquista.</h3><p>Conclua todas as etapas de um módulo. Sua revisão aparecerá aqui após 24 horas.</p><Link href="/stage/hiragana">Continuar aprendendo</Link></div>}
            {state.reviews.length>0&&<footer>{state.review_successes} revisões aprovadas <span>O intervalo cresce 12h a cada aprovação.</span></footer>}
          </section>
        </div>
        <aside className="elo-sidebar">
          <section className="elo-panel elo-summary"><h2>Resumo do Elo</h2><div className="elo-summary-body"><div className="elo-donut" role="img" aria-label={`${number(total)} RP totais`} style={{background:total?`conic-gradient(#ee5666 0deg ${fixed/total*360}deg,#ab70e8 ${fixed/total*360}deg ${(fixed+tables)/total*360}deg,#57555e ${(fixed+tables)/total*360}deg 360deg)`:'#343039'}}><span><strong>{number(total)}</strong><small>RP</small></span></div><dl><div><dt><i/>RP Fixo (aprendizado)</dt><dd>{number(fixed)}</dd></div><div><dt><i/>RP Tabelas (posições)</dt><dd>{number(tables)}</dd></div><div><dt><i/>RP Duelos (competitivo)</dt><dd>{number(competitive)}</dd></div></dl></div>
            <div className="elo-score-details"><span>Fixo conquistado <strong>{number(earned)} RP</strong></span><span>Suspenso por revisões <strong>{number(held)} RP</strong></span></div>
          </section>
          <section className="elo-panel elo-explanation"><BookOpen/><div><h2>Como funcionam as revisões?</h2><p>Após 24h, 35 RP ficam suspensos. Acerte 80% na revisão para recuperá-los. Se reprovar, recupere os 55 RP com 100% no teste completo. Cada aprovação aumenta o intervalo em 12h. Os módulos seguintes continuam liberados.</p></div></section>
          <section className="elo-panel elo-objectives"><h2><Target/>Próximos objetivos</h2><ul>{objectives.map((m)=><li key={m.id}>{completed.has(m.id)?<CircleCheck className="is-done"/>:<Circle/>}<span>Concluir: {content.STAGES.find((s)=>s.id===m.stage_id)?.title} — {m.title}{!m.is_available&&!completed.has(m.id)&&<small>Conteúdo em breve</small>}</span></li>)}</ul>
            {pending.length>0&&<div className="elo-rank-objectives"><h3><Layers3 size={15}/>Para avançar de elo</h3>{pending.map((p)=><p key={p.track}>{p.track}: {p.completed}/{p.required} módulos</p>)}</div>}
          </section>
        </aside>
      </div>
    </main>
  </div>;
}

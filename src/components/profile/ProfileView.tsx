'use client';
import { useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { BookOpen, Trophy, CalendarDays, BarChart3, Target, CircleCheck, Swords, Star, Tag, Flame, Lock, Check, Share2, Shield, Clock, GraduationCap } from 'lucide-react';
import { RankEmblem } from '@/components/leaderboard/RankEmblem';
import { DEFAULT_PROFILE_BANNER } from '@/lib/profile/daily';
import { formatStudyTime } from '@/lib/profile/study';
import type { ProfileOverview } from '@/lib/profile/service';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfileEditor } from './ProfileEditor';
import { ProfilePresence } from './ProfilePresence';
import './Profile.css';
const number = (value: number) => value.toLocaleString('pt-BR');
const kana: Record<string, string> = { hiragana: 'あ', katakana: 'カ', vocabulario: '語', gramatica: '文', kanji: '漢', leitura: '読' };
export function ProfileView({ data, owner = false }: { data: ProfileOverview; owner?: boolean }) {
  const [profile, setProfile] = useState(data.profile);
  const [shareMessage, setShareMessage] = useState('');
  const teacher = profile.role === 'teacher';   // professor não tem elo nem posição: não participa das classificações
  const progressLabel = teacher ? 'Acesso de professor' : 'Progresso de aprendizado';
  const progress = Math.min(100, Math.round(data.completedModules / Math.max(1, data.totalModules) * 100));
  async function share() {
    try { await navigator.clipboard.writeText(`${location.origin}/profile/${profile.id}`); setShareMessage('Link do perfil copiado'); }
    catch { setShareMessage('Não foi possível copiar o link.'); }
  }
  return <main className="profile-page">
    <section className="profile-hero" aria-label="Perfil público">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="profile-banner" src={profile.banner_url || DEFAULT_PROFILE_BANNER} alt="" fetchPriority="high"/>
      <div className="profile-hero-shade"/>
      <div className="profile-identity"><ProfileAvatar src={profile.avatar_url} name={profile.display_name} frame={profile.avatar_frame}/>
        <div className="profile-name-block"><h1>{profile.display_name}</h1><span className="profile-handle">@{profile.username}</span>
          <div className="profile-identity-meta">{teacher ? <span className="profile-rank-chip" style={{ color: '#9fc3ff' }}><GraduationCap size={13}/>Professor</span> : <span className="profile-rank-chip" style={{ color: data.rank.color }}><Shield size={13}/>{data.rank.romanized} {data.rank.division}</span>}<span className="profile-streak" title={data.stats.streak.today ? 'Você já estudou hoje' : 'Conclua um exercício hoje para manter a sequência'}><Flame size={18}/>{data.stats.streak.current} {data.stats.streak.current === 1 ? 'dia' : 'dias'}</span></div>
          <ProfilePresence userId={profile.id} initialOnline={data.online} owner={owner}/>
          <p className="profile-bio">{profile.bio || (owner ? 'Conte um pouco sobre você na sua bio.' : 'Uma nova jornada no japonês.')}</p>
        </div>
      </div>
      <div className="profile-hero-actions">{owner && <ProfileEditor profile={profile} onSaved={setProfile}/>}<button type="button" className="profile-button profile-share" aria-label="Copiar link do perfil" onClick={share}><Share2 size={18}/></button></div>
    </section>
    <p role="status" className="profile-share-message">{shareMessage}</p>
    <div className="profile-grid">
      <aside className="profile-left">
        {!teacher && <section className="profile-card profile-elo" style={{ '--profile-rank-color': data.rank.color } as CSSProperties}><h2>{owner ? 'Seu Elo' : 'Elo'}</h2><div><RankEmblem rank={data.rank}/><div><strong>{data.rank.romanized} {data.rank.division}</strong><span lang="ja">{data.rank.japanese} {data.rank.division}</span><div className="profile-rank-dots" aria-hidden="true">{[0,1,2].map((index) => <i key={index} data-active={index <= data.rank.index % 3}/>)}</div><b>{number(data.rp)} <small>RP</small></b></div></div></section>}
        {!teacher && <section className="profile-card profile-mini-card"><Trophy/><div><h2>Ranking global</h2><strong>{data.position ? `#${number(data.position)}` : '—'}</strong><p>{data.position ? 'Classificação atual' : 'Conclua atividades para participar'}</p></div></section>}
        <section className="profile-card profile-mini-card"><CalendarDays/><div><h2>Tempo no clube</h2><strong>{number(data.daysMember)} {data.daysMember === 1 ? 'dia' : 'dias'}</strong></div></section>
      </aside>
      <div className="profile-center">
        <section className="profile-card profile-learning"><header><h2><BookOpen/>{progressLabel}</h2><span>{data.completedModules} / {data.totalModules} módulos</span></header>
          <div className="profile-learning-progress"><div role="progressbar" aria-label={progressLabel} aria-valuenow={data.completedModules} aria-valuemin={0} aria-valuemax={data.totalModules}><span style={{ width: `${progress}%` }}/></div><b>{progress}%</b></div>
          <div className="profile-tracks">{data.tracks.map((track) => <div key={track.id} className="profile-track" data-available={track.available}>
            <span className="profile-track-badge"><span lang="ja">{kana[track.id] ?? '学'}</span>{!track.available ? <Lock size={11}/> : track.completed >= track.total ? <Check size={12}/> : null}</span>
            <strong>{track.title === 'Leitura e compreensão' ? 'Compreensão' : track.title}</strong><small>{track.available ? `${track.completed}/${track.total}` : 'Bloqueado'}</small>
          </div>)}</div>
        </section>
        <section className="profile-card profile-achievements"><header><h2><Star/>Conquistas em destaque</h2><span className="profile-soon">Em breve</span></header><div className="profile-achievement-placeholders" aria-hidden="true"><span>始</span><span>学</span><span>誉</span></div><p>Novas formas de celebrar cada passo da sua jornada.</p></section>
      </div>
      <aside className="profile-right">
        <section className="profile-card profile-status"><h2><BarChart3/>Status geral</h2><dl>
          <div><dt><BookOpen/>{teacher ? 'Módulos liberados pelo cargo' : 'Módulos concluídos'}</dt><dd>{number(data.completedModules)}</dd></div>
          <div><dt><Target/>Exercícios concluídos</dt><dd>{number(data.stats.exercises)}</dd></div>
          <div><dt><CircleCheck/>Taxa de acerto</dt><dd>{data.stats.accuracy}%</dd></div>
          <div><dt><Clock/>Horas de estudo</dt><dd title={`Hoje: ${formatStudyTime(data.study?.today ?? 0)}`}>{formatStudyTime(data.study?.total ?? 0)}</dd></div>
          {!teacher && <div><dt><Swords/>Duelos vencidos</dt><dd>{number(data.duelWins ?? 0)}</dd></div>}
        </dl></section>
        <section className="profile-card profile-title"><header><h2><Tag/>Título equipado</h2><span className="profile-soon">Em breve</span></header><div lang="ja" aria-hidden="true">称号</div><p>Um título para acompanhar a sua história.</p></section>
      </aside>
    </div>
    {!owner && <Link className="profile-ranking-link" href="/leaderboard">Voltar ao ranking</Link>}
  </main>;
}

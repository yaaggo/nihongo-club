'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Layers, Users, PenTool, Sliders, FlaskConical, ChevronsUp, GraduationCap, ArrowUpRight, RefreshCw, ShieldCheck } from 'lucide-react';
import type { SessionUser } from '@/types';
import type { AdminDashboardData } from '@/lib/db';
import type { LearningContent } from '@/lib/content/repository';
import { StudentAnalyticsView } from './StudentAnalyticsView';
import { StudentDrawingsView } from './StudentDrawingsView';
import { ModuleManagementView } from './ModuleManagementView';
import { ExerciseManagementView } from './ExerciseManagementView';
import { QuestionSandboxView } from './QuestionSandboxView';
import { RankUpTestView } from './RankUpTestView';
import { RolesView } from './RolesView';

const tabs = [
  { key: 'modules', label: 'Conteúdo e jornadas', detail: 'Organize o aprendizado', icon: Layers },
  { key: 'exercises', label: 'Exercícios', detail: 'Perguntas e disponibilidade', icon: Sliders },
  { key: 'analytics', label: 'Alunos e progresso', detail: 'Acompanhe a aprendizagem', icon: Users },
  { key: 'drawings', label: 'Caligrafia', detail: 'Revise as práticas', icon: PenTool },
  { key: 'sandbox', label: 'Prévia de questões', detail: 'Experimente os formatos', icon: FlaskConical },
  { key: 'rankup', label: 'Subida de elo', detail: 'Teste a animação e a música', icon: ChevronsUp },
  { key: 'roles', label: 'Cargos', detail: 'Defina quem é professor', icon: GraduationCap },
] as const;
type Tab = typeof tabs[number]['key'];
interface Props { user: SessionUser; content: LearningContent; analytics: AdminDashboardData; initialModuleId?: string }
export function AdminDashboard({ user, content, analytics, initialModuleId }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('modules');
  const refresh = () => router.refresh();
  return <div className="pb-16">
    <header className="flex flex-wrap justify-between gap-4 py-6 mb-6 border-b border-white/10">
      <div><p className="flex items-center gap-2 text-xs uppercase tracking-[.2em] text-[#ce858b]"><ShieldCheck size={15}/>Administração · NihongoClimb</p><h1 className="mt-3 text-3xl font-semibold tracking-tight">Um lugar para cuidar do aprendizado.</h1><p className="mt-2 text-sm text-[#a6a3aa]">Gerencie o conteúdo, organize as jornadas e acompanhe seus alunos.</p></div>
      <div className="flex items-center gap-3 self-end"><button onClick={refresh} className="admin-button"><RefreshCw size={15}/>Atualizar</button><Link href="/stage/hiragana" className="admin-button">Ver plataforma<ArrowUpRight size={15}/></Link></div>
    </header>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">{[
      ['Módulos publicados', content.MODULES.filter((m) => m.is_available).length],
      ['Em preparação', content.MODULES.filter((m) => !m.is_available).length],
      ['Alunos', analytics.kpis.totalStudents], ['Exercícios', content.EXERCISES.length],
    ].map(([label, value]) => <div key={label} className="rounded-2xl border border-white/10 bg-[#161419]/75 p-5"><p className="text-xs text-[#a6a3aa]">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p></div>)}</div>
    <div className="grid lg:grid-cols-[220px_minmax(0,1fr)] gap-7">
      <nav aria-label="Administração" className="flex lg:flex-col gap-2 overflow-x-auto lg:sticky lg:top-6 self-start">{tabs.map((item) => <button key={item.key} onClick={() => setTab(item.key)} aria-current={tab === item.key ? 'page' : undefined} className={`flex items-center gap-3 rounded-xl p-3 text-left shrink-0 transition-colors ${tab === item.key ? 'bg-[#b8323c]/15 text-[#ffacb2] border border-[#b8323c]/35' : 'text-[#a6a3aa] border border-transparent hover:bg-white/5'}`}><item.icon size={18}/><span><span className="block text-sm font-medium">{item.label}</span><span className="hidden lg:block text-[11px] opacity-65 mt-1">{item.detail}</span></span></button>)}<p className="hidden lg:block mt-6 px-3 text-xs text-[#77747c]">Conectado como @{user.username}</p></nav>
      <section className="min-w-0" aria-label={tabs.find((t) => t.key === tab)?.label}>
        {tab === 'modules' && <ModuleManagementView stages={content.STAGES} modules={content.MODULES} characters={content.CHARACTERS} words={content.WORDS} exercises={content.EXERCISES} onRefresh={refresh} initialModuleId={initialModuleId}/>}
        {tab === 'exercises' && <ExerciseManagementView modules={content.MODULES} exercises={content.EXERCISES} onRefresh={refresh} onJumpToSandbox={() => setTab('sandbox')}/>}
        {tab === 'analytics' && <StudentAnalyticsView data={analytics} onRefresh={refresh}/>}
        {tab === 'drawings' && <StudentDrawingsView/>}
        {tab === 'sandbox' && <QuestionSandboxView modules={content.MODULES} stages={content.STAGES}/>}
        {tab === 'rankup' && <RankUpTestView/>}
        {tab === 'roles' && <RolesView/>}
      </section>
    </div>
  </div>;
}

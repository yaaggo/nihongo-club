"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Layers,
  Users,
  PenTool,
  Sliders,
  FlaskConical,
  ChevronsUp,
  GraduationCap,
  ArrowUpRight,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type { SessionUser } from "@/types";
import type { AdminDashboardData } from "@/lib/db";
import type { LearningContent } from "@/lib/content/repository";
import { PageHeading } from "@/components/ui/PageHeading";
import { DAKUTEN_MODULE_ID } from "@/lib/journey/dakuten";
import { COMBO_LEGACY_MODULE_ID } from "@/lib/journey/combinacoes";
import "./AdminDashboard.css";
import { StudentAnalyticsView } from "./StudentAnalyticsView";
import { StudentDrawingsView } from "./StudentDrawingsView";
import { ModuleManagementView } from "./ModuleManagementView";
import { ExerciseManagementView } from "./ExerciseManagementView";
import { QuestionSandboxView } from "./QuestionSandboxView";
import { RankUpTestView } from "./RankUpTestView";
import { RolesView } from "./RolesView";

const groups = [
  {
    label: "Visão geral",
    items: [{ key: "overview", label: "Visão geral", icon: LayoutDashboard }],
  },
  {
    label: "Conteúdo",
    items: [
      { key: "modules", label: "Módulos e jornadas", icon: Layers },
      { key: "exercises", label: "Exercícios", icon: Sliders },
    ],
  },
  {
    label: "Pessoas",
    items: [
      { key: "analytics", label: "Alunos e progresso", icon: Users },
      { key: "drawings", label: "Caligrafia", icon: PenTool },
      { key: "roles", label: "Cargos", icon: GraduationCap },
    ],
  },
  {
    label: "Laboratório",
    items: [
      { key: "sandbox", label: "Prévia de questões", icon: FlaskConical },
      { key: "rankup", label: "Teste de elo", icon: ChevronsUp },
    ],
  },
] as const;
type Tab = (typeof groups)[number]["items"][number]["key"];
const validTab = (value?: string): value is Tab =>
  groups.some((group) => group.items.some((item) => item.key === value));
interface Props {
  user: SessionUser;
  content: LearningContent;
  analytics: AdminDashboardData;
  initialModuleId?: string;
  initialTab?: string;
}
export function AdminDashboard({
  user,
  content,
  analytics,
  initialModuleId,
  initialTab,
}: Props) {
  const router = useRouter();
  const tab: Tab = validTab(initialTab)
    ? initialTab
    : initialModuleId
      ? "modules"
      : "overview";
  const [refreshVersion, setRefreshVersion] = useState(0);
  const refresh = () => {
    setRefreshVersion((n) => n + 1);
    router.refresh();
  };
  const href = (next: Tab) =>
    `/admin?tab=${next}${initialModuleId && next === "modules" ? `&module=${encodeURIComponent(initialModuleId)}` : ""}`;
  const managedModules = content.MODULES.filter(
    (m) => m.id !== DAKUTEN_MODULE_ID && m.id !== COMBO_LEGACY_MODULE_ID,
  );
  const missing = managedModules
    .map((m) => ({
      module: m,
      gaps: [
        !content.CHARACTERS.some((c) => c.module_id === m.id) && "caracteres",
        !content.WORDS.some((w) => w.module_id === m.id) && "palavras",
        !content.EXERCISES.some(
          (e) => e.module_id === m.id && e.is_available,
        ) && "exercícios disponíveis",
      ].filter(Boolean),
    }))
    .filter((x) => x.gaps.length);
  return (
    <div className="admin-dashboard min-w-0 pb-16">
      <PageHeading
        className="admin-heading"
        icon={ShieldCheck}
        kicker="管理"
        title="Administração"
        description="Cuide do conteúdo e acompanhe o aprendizado."
      >
        <div className="flex flex-wrap gap-2">
          <button onClick={refresh} className="admin-button">
            <RefreshCw size={15} />
            Atualizar
          </button>
          <Link href="/stage/hiragana" className="admin-button">
            Ver plataforma
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </PageHeading>
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[210px_minmax(0,1fr)] gap-7">
        <div className="min-w-0">
          <label className="block text-sm lg:hidden">
            Seção
            <select
              className="admin-input mt-1"
              value={tab}
              onChange={(e) => router.push(href(e.target.value as Tab))}
            >
              {groups.map((group) => (
                <optgroup label={group.label} key={group.label}>
                  {group.items.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <nav
            aria-label="Administração"
            className="hidden lg:flex lg:flex-col gap-4 self-start lg:sticky lg:top-6 rounded-2xl border border-white/10 bg-[#161419]/50 p-3"
          >
            {groups.map((group) => (
              <div key={group.label} className="shrink-0">
                <p className="px-3 pb-1 text-[11px] uppercase tracking-wider text-[#8f898e]">
                  {group.label}
                </p>
                <div className="flex lg:flex-col gap-1">
                  {group.items.map((item) => (
                    <Link
                      key={item.key}
                      href={href(item.key)}
                      aria-current={tab === item.key ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm whitespace-nowrap ${tab === item.key ? "bg-[#b8323c]/20 text-[#ffb0b6]" : "text-[#bbb5ba] hover:bg-white/5"}`}
                    >
                      <item.icon size={17} />
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
            <p className="hidden lg:block px-3 text-xs text-[#77747c]">
              Conectado como @{user.username}
            </p>
          </nav>
        </div>
        <section
          className="min-w-0"
          aria-label={groups
            .map((g) => g.items.find((t) => t.key === tab)?.label)
            .find(Boolean)}
        >
          {tab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] xl:grid-cols-4 gap-3">
                {[
                  [
                    "Módulos publicados",
                    managedModules.filter((m) => m.is_available).length,
                  ],
                  [
                    "Rascunhos",
                    managedModules.filter((m) => !m.is_available).length,
                  ],
                  ["Alunos", analytics.kpis.totalStudents],
                  ["Tentativas concluídas", analytics.kpis.completedAttempts],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-white/10 bg-[#161419]/75 p-5"
                  >
                    <p className="text-xs text-[#aaa]">{label}</p>
                    <p className="mt-2 text-3xl font-semibold">{value}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#161419]/75 p-5">
                <h3 className="font-semibold">Preparar conteúdo</h3>
                <p className="mt-1 text-sm text-[#aaa]">
                  Módulos que precisam de caracteres, palavras ou exercícios
                  para continuar a preparação.
                </p>
                {missing.length ? (
                  <ul className="mt-3 divide-y divide-white/10">
                    {missing.map(({ module, gaps }) => (
                      <li
                        key={module.id}
                        className="py-3 flex flex-wrap justify-between gap-2"
                      >
                        <span>
                          {module.title} (
                          {module.is_available ? "publicado" : "rascunho"}){" "}
                          <span className="text-sm text-[#aaa]">
                            · sem {gaps.join(", ")}
                          </span>
                        </span>
                        <Link
                          className="text-sm text-[#ff9ca2]"
                          href={`/admin?tab=modules&module=${encodeURIComponent(module.id)}`}
                        >
                          Revisar →
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-[#aaa]">
                    Nenhuma pendência identificada.
                  </p>
                )}
              </div>
              <section className="rounded-2xl border border-white/10 bg-[#161419]/75 p-5">
                <div className="flex justify-between gap-3">
                  <h3 className="font-semibold">Atividade recente</h3>
                  <Link
                    href={href("analytics")}
                    className="text-sm text-[#ff9ca2]"
                  >
                    Ver alunos →
                  </Link>
                </div>
                {analytics.recentActivity.length ? (
                  <ul className="mt-3 divide-y divide-white/10">
                    {analytics.recentActivity.slice(0, 5).map((a) => (
                      <li key={a.id} className="py-2 text-sm">
                        <b>{a.display_name}</b> · {a.title}{" "}
                        <span className="text-[#aaa]">
                          · {new Date(a.timestamp).toLocaleDateString("pt-BR")}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-[#aaa]">
                    Nenhuma tentativa registrada.
                  </p>
                )}
              </section>
              <div className="flex flex-wrap gap-3">
                <Link className="admin-button" href={href("modules")}>
                  Gerenciar conteúdo
                </Link>
                <Link className="admin-button" href={href("analytics")}>
                  Acompanhar alunos
                </Link>
                <Link className="admin-button" href={href("sandbox")}>
                  Abrir laboratório
                </Link>
              </div>
            </div>
          )}
          {tab === "modules" && (
            <ModuleManagementView
              key={initialModuleId ?? "default"}
              stages={content.STAGES}
              modules={content.MODULES}
              characters={content.CHARACTERS}
              words={content.WORDS}
              exercises={content.EXERCISES}
              onRefresh={refresh}
              initialModuleId={initialModuleId}
            />
          )}
          {tab === "exercises" && (
            <ExerciseManagementView
              modules={content.MODULES}
              exercises={content.EXERCISES}
              onRefresh={refresh}
              onJumpToSandbox={() => router.push(href("sandbox"))}
            />
          )}
          {tab === "analytics" && (
            <StudentAnalyticsView data={analytics} onRefresh={refresh} />
          )}
          {tab === "drawings" && (
            <StudentDrawingsView refreshVersion={refreshVersion} />
          )}
          {tab === "sandbox" && (
            <QuestionSandboxView
              modules={content.MODULES}
              stages={content.STAGES}
            />
          )}
          {tab === "rankup" && <RankUpTestView />}
          {tab === "roles" && <RolesView key={refreshVersion} />}
        </section>
      </div>
    </div>
  );
}

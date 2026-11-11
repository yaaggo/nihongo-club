"use client";
import { useMemo, useState } from "react";
import type { AdminDashboardData } from "@/lib/db";
export function StudentAnalyticsView({
  data,
  onRefresh,
}: {
  data: AdminDashboardData;
  onRefresh: () => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const [selected, setSelected] = useState<string | null>(null);
  const students = useMemo(
    () =>
      data.students
        .filter(
          (s) =>
            `${s.username} ${s.display_name}`
              .toLowerCase()
              .includes(search.toLowerCase()) &&
            (filter !== "inactive" || !s.totalAttempts),
        )
        .sort((a, b) =>
          sort === "accuracy"
            ? b.accuracyPercent - a.accuracyPercent
            : sort === "name"
              ? a.display_name.localeCompare(b.display_name, "pt-BR")
              : (b.lastActive ?? "").localeCompare(a.lastActive ?? ""),
        ),
    [data.students, search, filter, sort],
  );
  const active = data.students.find((s) => s.id === selected);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Alunos e progresso</h2>
          <p className="mt-1 text-sm text-[#aaa]">
            Dados de tentativas dos alunos; professores e administradores ficam
            fora desta visão.
          </p>
        </div>
        <button className="admin-button" onClick={onRefresh}>
          Atualizar dados
        </button>
      </header>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {[
          ["Alunos", data.kpis.totalStudents],
          ["Tentativas", data.kpis.totalAttempts],
          ["Finalizadas", data.kpis.completedAttempts],
          ["Precisão nas respostas", `${data.kpis.avgAccuracyPercent}%`],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-white/10 bg-[#161419]/75 p-5"
          >
            <p className="text-xs text-[#aaa]">{label}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <section className="rounded-2xl border border-white/10 bg-[#161419]/75 p-5">
        <h3 className="font-semibold">Alunos</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="text-sm">
            Buscar
            <input
              className="admin-input mt-1"
              placeholder="Nome ou usuário"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="text-sm">
            Prática
            <select
              className="admin-input mt-1"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Todos</option>
              <option value="inactive">Sem tentativas</option>
            </select>
          </label>
          <label className="text-sm">
            Ordenar por
            <select
              className="admin-input mt-1"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="recent">Última tentativa</option>
              <option value="accuracy">Precisão</option>
              <option value="name">Nome</option>
            </select>
          </label>
        </div>
        {!students.length ? (
          <p className="mt-5 text-sm text-[#aaa]">Nenhum aluno encontrado.</p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10">
            {students.map((s) => (
              <li key={s.id}>
                <button
                  className="w-full flex flex-wrap items-center justify-between gap-3 py-3 text-left hover:text-white"
                  onClick={() => setSelected(selected === s.id ? null : s.id)}
                  aria-expanded={selected === s.id}
                >
                  <span>
                    <b>{s.display_name}</b>
                    <span className="block text-xs text-[#aaa]">
                      @{s.username}
                    </span>
                  </span>
                  <span className="text-sm text-[#aaa]">
                    {s.totalAttempts} tentativas ·{" "}
                    {s.totalCorrect + s.totalIncorrect
                      ? `${s.accuracyPercent}% de acerto`
                      : "Sem respostas"}{" "}
                    ·{" "}
                    {s.lastActive
                      ? new Date(s.lastActive).toLocaleDateString("pt-BR")
                      : "Sem tentativa"}
                  </span>
                </button>
                {active?.id === s.id && (
                  <div className="pb-4 text-sm text-[#aaa]">
                    <p>
                      {s.completedSteps} registros de etapas ·{" "}
                      {s.mnemonicsCount} mnemônicas
                    </p>
                    <p className="mt-2">Últimas tentativas</p>
                    {s.attempts.length ? (
                      <ul>
                        {s.attempts.map((a) => (
                          <li key={a.id} className="mt-1">
                            {a.exercise_title} ·{" "}
                            {a.is_completed ? "Finalizada" : "Não finalizada"} ·{" "}
                            {new Date(a.started_at).toLocaleString("pt-BR")} ·{" "}
                            {a.correct_answers} acertos · {a.incorrect_answers}{" "}
                            erros
                            {a.duration_ms
                              ? ` · ${(a.duration_ms / 1000).toFixed(1)}s`
                              : ""}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>Ainda não há tentativas.</p>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-2xl border border-white/10 bg-[#161419]/75 p-5">
        <h3 className="font-semibold">Erros por tipo de exercício</h3>
        <p className="mt-1 text-sm text-[#aaa]">
          Proporção de respostas erradas nas tentativas registradas.
        </p>
        <ul className="mt-3 divide-y divide-white/10">
          {data.errorAnalysis.byExerciseType.map((item) => (
            <li
              key={item.type}
              className="flex justify-between gap-3 py-3 text-sm"
            >
              <span>{item.label}</span>
              <span className="text-[#aaa]">
                {item.totalAttempts
                  ? `${item.errorRate}% · ${item.totalErrors} erros`
                  : "Sem tentativas"}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl border border-white/10 bg-[#161419]/75 p-5">
        <h3 className="font-semibold">Atividade recente</h3>
        <p className="mt-1 text-sm text-[#aaa]">
          Até 15 tentativas; use Atualizar dados para consultar novamente.
        </p>
        {data.recentActivity.length ? (
          <ul className="mt-3 divide-y divide-white/10">
            {data.recentActivity.map((a) => (
              <li key={a.id} className="py-3 text-sm">
                <b>{a.display_name}</b> · {a.title}
                <span className="block text-xs text-[#aaa]">
                  {a.detail} · {new Date(a.timestamp).toLocaleString("pt-BR")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-[#aaa]">
            Nenhuma atividade registrada.
          </p>
        )}
      </section>
    </div>
  );
}

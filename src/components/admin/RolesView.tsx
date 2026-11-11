"use client";
import { useEffect, useState } from "react";
import { GraduationCap, UserRound } from "lucide-react";
import { isAdministrator } from "@/lib/auth/admin";
import { ROLE_LABEL } from "@/lib/auth/roles";
import { AdminDialog } from "./AdminDialog";
import type { AccountRole } from "@/lib/db";
import type { UserRole } from "@/types";

/** Painel admin → Cargos: define quem é professor. Professor usa o site, mas não participa de nenhuma classificação. */
export function RolesView() {
  const [accounts, setAccounts] = useState<AccountRole[] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState<{
    account: AccountRole;
    role: UserRole;
  } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const response = await fetch("/api/admin/roles", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "Não foi possível listar as contas.");
        if (alive) {
          setAccounts(data.accounts);
          setError("");
        }
      } catch (err) {
        if (alive)
          setError(err instanceof Error ? err.message : "Falha de conexão.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [retry]);

  async function change(account: AccountRole, role: UserRole) {
    if (saving) return;
    setSaving(account.id);
    setError("");
    try {
      const response = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: account.id, role }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Não foi possível alterar o cargo.");
      setAccounts(
        (list) =>
          list?.map((item) =>
            item.id === account.id ? { ...item, role } : item,
          ) ?? list,
      );
      setPending(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha de conexão.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <section
      className="rounded-2xl border border-white/10 bg-[#161419]/75 p-6 max-w-3xl"
      aria-labelledby="roles-title"
    >
      <h2 id="roles-title" className="text-lg font-semibold">
        Cargos
      </h2>
      <p className="mt-1 text-sm text-[#a6a3aa]">
        Professores usam o site normalmente, mas{" "}
        <b className="text-white">não participam de nenhuma classificação</b>:
        não aparecem nos rankings, não ganham RP e não entram em duelos. A
        mudança vale na hora.
      </p>
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          {error}{" "}
          <button
            className="admin-button"
            onClick={() => setRetry((n) => n + 1)}
          >
            Tentar novamente
          </button>
        </p>
      )}
      {!accounts && !error && (
        <p className="mt-6 text-sm text-[#a6a3aa]">Carregando contas…</p>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          Buscar conta
          <input
            className="admin-input mt-1"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="text-sm">
          Cargo
          <select
            className="admin-input mt-1"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Todos</option>
            <option value="student">Alunos</option>
            <option value="teacher">Professores</option>
            <option value="admin">Administradores</option>
          </select>
        </label>
      </div>
      <ul className="mt-5 divide-y divide-white/10">
        {accounts
          ?.filter(
            (a) =>
              `${a.display_name} ${a.username}`
                .toLowerCase()
                .includes(search.toLowerCase()) &&
              (filter === "all" ||
                (filter === "admin"
                  ? isAdministrator(a)
                  : !isAdministrator(a) && (a.role ?? "student") === filter)),
          )
          .map((account) => {
            const admin = isAdministrator(account);
            return (
              <li
                key={account.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{account.display_name}</p>
                  <p className="truncate text-xs text-[#a6a3aa]">
                    @{account.username}
                  </p>
                </div>
                {admin ? (
                  <span className="text-xs text-[#a6a3aa]">Administrador</span>
                ) : (
                  <div
                    role="group"
                    aria-label={`Cargo de ${account.display_name}`}
                    className="inline-flex overflow-hidden rounded-xl border border-white/15"
                  >
                    {(["student", "teacher"] as const).map((role) => (
                      <button
                        key={role}
                        type="button"
                        disabled={saving === account.id}
                        aria-pressed={(account.role ?? "student") === role}
                        onClick={() =>
                          (account.role ?? "student") !== role &&
                          setPending({ account, role })
                        }
                        className={`inline-flex items-center gap-2 px-4 py-2 text-sm transition-colors ${account.role === role ? "bg-[#b8323c]/25 text-[#ffb0b6]" : "text-[#c9c6cf] hover:bg-white/5"}`}
                      >
                        {role === "teacher" ? (
                          <GraduationCap size={15} />
                        ) : (
                          <UserRound size={15} />
                        )}
                        {ROLE_LABEL[role]}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
      </ul>
      {pending && (
        <AdminDialog
          title="Confirmar alteração de cargo"
          onClose={() => !saving && setPending(null)}
        >
          <h3 className="text-lg font-semibold">
            Alterar cargo de {pending.account.display_name}?
          </h3>
          <p className="mt-3 text-sm text-[#aaa]">
            {pending.role === "teacher"
              ? "Como professor, não participará de rankings ou duelos e não ganhará RP."
              : "Como aluno, poderá participar das classificações conforme as regras do site."}{" "}
            A mudança vale na hora.
          </p>
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-300">
              {error}
            </p>
          )}
          <div className="mt-5 flex gap-3">
            <button
              className="admin-button"
              disabled={!!saving}
              onClick={() => setPending(null)}
            >
              Cancelar
            </button>
            <button
              className="admin-button"
              disabled={!!saving}
              onClick={() => void change(pending.account, pending.role)}
            >
              {saving ? "Salvando…" : `Confirmar ${ROLE_LABEL[pending.role]}`}
            </button>
          </div>
        </AdminDialog>
      )}
    </section>
  );
}

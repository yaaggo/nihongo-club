import { isAdministrator } from "@/lib/auth/admin";
import { getContent } from "@/lib/content/repository";
import { getAdminDashboardData } from "@/lib/db";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { Navbar } from "@/components/ui/Navbar";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const metadata = {
  title: "Painel do Administrador | NihongoClimb",
  description:
    "Gestão de módulos, análise de desempenho de alunos e sandbox de exercícios.",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ module?: string; tab?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  if (!isAdministrator(user)) {
    redirect("/dashboard");
  }

  const [content, analytics, query] = await Promise.all([
    getContent(),
    getAdminDashboardData(),
    searchParams,
  ]);
  return (
    <div className="min-h-screen text-[#E8E8E8] relative flex flex-col">
      <Navbar user={user} />

      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <AdminDashboard
          user={user}
          content={content}
          analytics={analytics}
          initialModuleId={query.module}
          initialTab={query.tab}
        />
      </main>
    </div>
  );
}

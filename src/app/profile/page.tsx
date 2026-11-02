import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { getProfileById, getAllUserStats } from '@/lib/db';
import { EXERCISES, STAGE_CHALLENGES } from '@/lib/content/data';
import { Navbar } from '@/components/ui/Navbar';
import { ProfileEditor } from '@/components/profile/ProfileEditor';
import { Clock, Flame, Trophy } from 'lucide-react';

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const profile = await getProfileById(user.id);
  const { exerciseBests, challengeBest } = await getAllUserStats(user.id);

  const createdAt = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
      })
    : 'Recentemente';

  function formatTime(ms: number) {
    return `${(ms / 1000).toFixed(2)}s`;
  }

  return (
    <div className="min-h-screen bg-[#0B0C0F] text-[#F1F0ED]">
      <Navbar user={user} />

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#F1F0ED] tracking-tight">
            Seu Perfil
          </h1>
          <p className="text-xs text-[#A1A3AA] mt-0.5">
            Gerencie sua identidade visual e acompanhe seus recordes
          </p>
        </div>

        {/* Profile Editor */}
        <ProfileEditor user={user} createdAtText={createdAt} />

        {/* Personal Records Summary */}
        <div className="bg-[#171A20] border border-[#292D35] rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2 mb-6">
            <Trophy className="w-5 h-5 text-[#B8323C]" />
            <h3 className="text-base font-bold text-[#F1F0ED]">
              Seus Recordes Pessoais
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Speedrun Exercises */}
            <div className="space-y-3">
              <span className="text-xs font-semibold text-[#A1A3AA] uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#B8323C]" /> Speedruns Individuais
              </span>

              {EXERCISES.map((ex) => {
                const best = exerciseBests[ex.id];
                return (
                  <div
                    key={ex.id}
                    className="p-3.5 rounded-xl bg-[#0B0C0F] border border-[#292D35] flex items-center justify-between text-xs"
                  >
                    <span className="text-[#F1F0ED] font-medium">{ex.title}</span>
                    <span className={`font-mono font-semibold ${best ? 'text-[#B8323C]' : 'text-[#666A73]'}`}>
                      {best ? formatTime(best.duration_ms) : 'Não concluído'}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Stage Challenge */}
            <div className="space-y-3">
              <span className="text-xs font-semibold text-[#A1A3AA] uppercase tracking-wider flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#B8323C]" /> Desafio de Sobrevivência
              </span>

              {STAGE_CHALLENGES.map((ch) => (
                <div
                  key={ch.id}
                  className="p-3.5 rounded-xl bg-[#0B0C0F] border border-[#292D35] flex items-center justify-between text-xs"
                >
                  <span className="text-[#F1F0ED] font-medium">{ch.title}</span>
                  <span className={`font-mono font-semibold ${challengeBest ? 'text-[#B8323C]' : 'text-[#666A73]'}`}>
                    {challengeBest
                      ? `${challengeBest.correct_answers} acertos`
                      : 'Não concluído'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';

import { getProfileById, getAllUserStats } from '@/lib/db';
import { getContent } from '@/lib/content/repository';
import { Navbar } from '@/components/ui/Navbar';
import { ProfileEditor } from '@/components/profile/ProfileEditor';
import { Clock, Flame, Trophy } from 'lucide-react';

export default async function ProfilePage() {
  const user = await getCurrentUser();
  const { EXERCISES, STAGE_CHALLENGES } = await getContent();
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
    <div className="min-h-screen text-[#E8E8E8]">
      <Navbar user={user} />

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#E8E8E8] tracking-tight">
            Seu Perfil
          </h1>
          <p className="text-xs text-[#777980] mt-0.5">
            Gerencie sua identidade visual e acompanhe seus recordes
          </p>
        </div>

        {/* Profile Editor */}
        <ProfileEditor user={user} createdAtText={createdAt} />

        {/* Personal Records Summary */}
        <div className="bg-[#151619] border border-[#292B30] rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2 mb-6">
            <Trophy className="w-5 h-5 text-[#B83C45]" />
            <h3 className="text-base font-bold text-[#E8E8E8]">
              Seus Recordes Pessoais
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Speedrun Exercises */}
            <div className="space-y-3">
              <span className="text-xs font-semibold text-[#777980] uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#B83C45]" /> Speedruns Individuais
              </span>

              {EXERCISES.map((ex) => {
                const best = exerciseBests[ex.id];
                return (
                  <div
                    key={ex.id}
                    className="p-3.5 rounded-xl bg-[#101114] border border-[#292B30] flex items-center justify-between text-xs"
                  >
                    <span className="text-[#E8E8E8] font-medium">{ex.title}</span>
                    <span className={`font-mono font-semibold ${best ? 'text-[#B83C45]' : 'text-[#666A73]'}`}>
                      {best ? formatTime(best.duration_ms) : 'Não concluído'}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Stage Challenge */}
            <div className="space-y-3">
              <span className="text-xs font-semibold text-[#777980] uppercase tracking-wider flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#B83C45]" /> Desafio de Sobrevivência
              </span>

              {STAGE_CHALLENGES.map((ch) => (
                <div
                  key={ch.id}
                  className="p-3.5 rounded-xl bg-[#101114] border border-[#292B30] flex items-center justify-between text-xs"
                >
                  <span className="text-[#E8E8E8] font-medium">{ch.title}</span>
                  <span className={`font-mono font-semibold ${challengeBest ? 'text-[#B83C45]' : 'text-[#666A73]'}`}>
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

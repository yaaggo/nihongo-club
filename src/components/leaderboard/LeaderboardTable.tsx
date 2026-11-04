import Link from 'next/link';
import React from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { Trophy, Clock, Flame } from 'lucide-react';

export interface LeaderboardRow {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  rankPosition: number;
  primaryValue: string; // e.g. "3.42s" or "28 acertos"
  secondaryValue?: string; // e.g. "0 erros" or "1m 12s"
}

interface LeaderboardTableProps {
  currentUserId?: string;
  title: string;
  subtitle?: string;
  type: 'speedrun' | 'challenge';
  rows: LeaderboardRow[];
}

export function LeaderboardTable({
  currentUserId,
  title,
  subtitle,
  type,
  rows,
}: LeaderboardTableProps) {
  const isSpeedrun = type === 'speedrun';

  return (
    <div className="bg-[#151619] border border-[#292B30] rounded-xl overflow-hidden">
      {/* Table Header */}
      <div className="p-4 sm:p-5 border-b border-[#292B30] flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[#E8E8E8] flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#B83C45]" />
            {title}
          </h3>
          {subtitle && <p className="text-xs text-[#777980] mt-0.5">{subtitle}</p>}
        </div>
        <div className="text-xs text-[#777980] font-mono flex items-center gap-1.5">
          {isSpeedrun ? (
            <>
              <Clock className="w-3.5 h-3.5 text-[#B83C45]" /> Menor tempo
            </>
          ) : (
            <>
              <Flame className="w-3.5 h-3.5 text-[#B83C45]" /> Mais acertos
            </>
          )}
        </div>
      </div>

      {/* Rows */}
      {rows.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#777980]">
          Nenhum recorde registrado ainda. Seja o primeiro a completar este desafio!
        </div>
      ) : (
        <div className="divide-y divide-[#292B30]">
          {rows.map((row) => {
            const isMe = row.userId === currentUserId;
            const isTop3 = row.rankPosition <= 3;

            return (
              <div
                key={row.userId}
                className={`flex items-center justify-between px-4 sm:px-5 py-3 transition-colors ${
                  isMe
                    ? 'bg-[#B83C45]/5 border-l-2 border-[#B83C45]'
                    : 'hover:bg-[#1D1F23]/50'
                }`}
              >
                {/* Left: Rank & User */}
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  <div
                    className={`w-6 text-center text-xs font-semibold ${
                      row.rankPosition === 1
                        ? 'text-[#B83C45] font-bold'
                        : row.rankPosition === 2
                        ? 'text-[#777980]'
                        : row.rankPosition === 3
                        ? 'text-[#C49A5A]'
                        : 'text-[#666A73]'
                    }`}
                  >
                    {isTop3 ? (
                      <span className="inline-flex items-center justify-center">
                        #{row.rankPosition}
                      </span>
                    ) : (
                      `#${row.rankPosition}`
                    )}
                  </div>

                  <Link href={`/profile/${row.userId}`} aria-label={`Ver perfil de ${row.displayName}`}><Avatar src={row.avatarUrl} name={row.displayName} size="sm" /></Link>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Link href={`/profile/${row.userId}`} className="text-xs font-medium text-[#E8E8E8] truncate hover:text-[#ef9aa3]">
                        {row.displayName}
                      </Link>
                      {isMe && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#B83C45]/15 text-[#D15A61] font-medium">
                          você
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#777980] block truncate">
                      @{row.username}
                    </span>
                  </div>
                </div>

                {/* Right: Scores */}
                <div className="text-right shrink-0">
                  <div className="text-xs font-bold text-[#E8E8E8] font-mono">
                    {row.primaryValue}
                  </div>
                  {row.secondaryValue && (
                    <div className="text-[10px] text-[#777980]">
                      {row.secondaryValue}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

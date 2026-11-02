'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { SessionUser } from '@/types';
import { Avatar } from './Avatar';
import { Trophy, BookOpen, User as UserIcon, LogOut } from 'lucide-react';

interface NavbarProps {
  user: SessionUser;
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch {
      router.push('/login');
    }
  }

  const navItems = [
    { href: '/dashboard', label: 'Início', sublabel: 'ホーム', icon: BookOpen },
    { href: '/leaderboard', label: 'Rankings', sublabel: '順位', icon: Trophy },
    { href: '/profile', label: 'Perfil', sublabel: '個人', icon: UserIcon },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-[#0B0C0F]/95 backdrop-blur-md border-b border-[#292D35]">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Brand with Hanko Motif */}
        <Link href="/dashboard" className="flex items-center gap-3 group">
          <div className="relative w-8 h-8 rounded-lg bg-[#171A20] border border-[#292D35] flex items-center justify-center text-[#F1F0ED] font-serif font-bold text-sm transition-colors group-hover:border-[#B8323C]">
            <span>日</span>
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#B8323C]" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-semibold tracking-tight text-[#F1F0ED] text-base">
              Nihongo<span className="text-[#B8323C]">Club</span>
            </span>
            <span className="text-[10px] text-[#A1A3AA] font-serif tracking-widest hidden sm:inline opacity-70">
              日本語
            </span>
          </div>
        </Link>

        {/* Navigation Links */}
        <nav className="flex items-center gap-1 sm:gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== '/dashboard' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'text-[#F1F0ED] bg-[#171A20] border border-[#292D35] shadow-sm'
                    : 'text-[#A1A3AA] hover:text-[#F1F0ED] hover:bg-[#171A20]/60'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${isActive ? 'text-[#B8323C]' : 'text-[#666A73]'}`}
                />
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Pill & Logout */}
        <div className="flex items-center gap-3">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 py-1 px-2.5 rounded-xl bg-[#171A20] border border-[#292D35] hover:border-[#B8323C]/50 transition-colors"
          >
            <Avatar src={user.avatar_url} name={user.display_name} size="sm" />
            <span className="text-xs font-medium text-[#F1F0ED] hidden md:inline max-w-[120px] truncate">
              {user.display_name}
            </span>
          </Link>

          <button
            onClick={handleLogout}
            title="Sair da conta"
            className="p-2 rounded-xl text-[#A1A3AA] hover:text-[#B8323C] hover:bg-[#171A20] border border-transparent hover:border-[#292D35] transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

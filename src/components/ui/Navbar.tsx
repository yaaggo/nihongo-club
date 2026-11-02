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
    { href: '/dashboard', label: 'Dashboard', icon: BookOpen },
    { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    { href: '/profile', label: 'Perfil', icon: UserIcon },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-[#101114]/90 backdrop-blur-md border-b border-[#22252B]">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Brand */}
        <Link href="/dashboard" className="flex items-center gap-3 group">
          <div className="w-8 h-8 rounded-lg bg-[#191B20] border border-[#2B2F38] flex items-center justify-center text-[#A78BFA] font-semibold text-sm transition-colors group-hover:border-[#A78BFA]/50">
            日
          </div>
          <span className="font-medium tracking-tight text-[#F1F1F1] text-base">
            Nihongo<span className="text-[#A78BFA]">Club</span>
          </span>
        </Link>

        {/* Navigation Links */}
        <nav className="flex items-center gap-1 md:gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-[#F1F1F1] bg-[#191B20] border border-[#2B2F38]'
                    : 'text-[#9297A1] hover:text-[#F1F1F1] hover:bg-[#191B20]/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#A78BFA]' : 'text-[#9297A1]'}`} />
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Pill & Logout */}
        <div className="flex items-center gap-3">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 py-1 px-2 rounded-lg bg-[#191B20]/70 border border-[#2B2F38] hover:border-[#A78BFA]/40 transition-colors"
          >
            <Avatar src={user.avatar_url} name={user.display_name} size="sm" />
            <span className="text-xs font-medium text-[#F1F1F1] hidden md:inline max-w-[120px] truncate">
              {user.display_name}
            </span>
          </Link>

          <button
            onClick={handleLogout}
            title="Sair da conta"
            className="p-1.5 rounded-lg text-[#9297A1] hover:text-[#EF4444] hover:bg-[#191B20] border border-transparent hover:border-[#2B2F38] transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

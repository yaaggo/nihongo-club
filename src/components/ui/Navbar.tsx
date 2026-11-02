'use client';

import React from 'react';
import Image from 'next/image';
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
    <header className="sticky top-0 z-40 w-full bg-[#101114]/95 backdrop-blur-md border-b border-[#292B30]">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Brand with Official Logo Asset */}
        <Link href="/dashboard" className="flex items-center gap-2.5 group">
          <Image
            src="/images/logo-sun.png"
            alt="日"
            width={32}
            height={26}
            className="h-6 w-auto object-contain select-none transition-transform group-hover:scale-105"
          />
          <div className="flex items-baseline gap-1.5">
            <span className="font-normal tracking-tight text-[#E8E8E8] text-base">
              Nihongo<span className="text-[#B83C45]">Club</span>
            </span>
            <span className="text-[10px] text-[#777980] font-serif tracking-widest hidden sm:inline opacity-70">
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
                    ? 'text-[#E8E8E8] bg-[#151619] border border-[#292B30] shadow-sm'
                    : 'text-[#777980] hover:text-[#E8E8E8] hover:bg-[#151619]/60'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${isActive ? 'text-[#B83C45]' : 'text-[#85878D]'}`}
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
            className="flex items-center gap-2.5 py-1 px-2.5 rounded-xl bg-[#151619] border border-[#292B30] hover:border-[#B83C45]/50 transition-colors"
          >
            <Avatar src={user.avatar_url} name={user.display_name} size="sm" />
            <span className="text-xs font-medium text-[#E8E8E8] hidden md:inline max-w-[120px] truncate">
              {user.display_name}
            </span>
          </Link>

          <button
            onClick={handleLogout}
            title="Sair da conta"
            className="p-2 rounded-xl text-[#777980] hover:text-[#B83C45] hover:bg-[#151619] border border-transparent hover:border-[#292B30] transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

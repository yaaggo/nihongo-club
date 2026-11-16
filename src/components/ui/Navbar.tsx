'use client';
import { BrandName } from '@/components/ui/BrandName';
import { isAdministrator } from '@/lib/auth/admin';
import { ActivityStreak } from '@/components/profile/ActivityStreak';

import React, { useState, useEffect } from 'react';
import { UserMenu } from '@/components/ui/user-menu/UserMenu';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { SessionUser } from '@/types';
import {
  House,
  BookOpen,
  Trophy,
  User,
  ShieldCheck,
  PenTool,
  Swords,
} from 'lucide-react';

interface NavbarProps {
  user: SessionUser;
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  // Revisões vencidas: bolinha vermelha em "Aprender" até a revisão ser feita (consulta ao entrar em cada tela).
  const [dueReviews, setDueReviews] = useState(0);
  useEffect(() => {
    let alive = true;
    const check = () => {
      if (typeof fetch !== 'function') return;
      fetch('/api/reviews/pending', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null))
        .then((data: { due?: number } | null) => { if (alive && data) setDueReviews(Number(data.due) || 0); }).catch(() => {});
    };
    check();
    window.addEventListener('nihongo:review-check', check);
    return () => { alive = false; window.removeEventListener('nihongo:review-check', check); };
  }, [pathname]);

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
    { href: '/dashboard', label: 'Início', icon: House, isHome: true },
    { href: '/stage/hiragana', label: 'Aprender', icon: BookOpen, badge: dueReviews > 0 },
    { href: '/duels', label: 'Duelo', icon: Swords },
    { href: '/leaderboard', label: 'Rankings', icon: Trophy },
    { href: '/quadros', label: 'Quadros', icon: PenTool },
    { href: '/profile', label: 'Perfil', icon: User },
    ...(isAdministrator(user) ? [{ href: '/admin', label: 'Admin', icon: ShieldCheck, isHome: false }] : []),
  ];

  return (
    <header className="site-navbar sticky top-0 z-50 w-full bg-gradient-to-b from-[rgba(4,4,6,.92)] via-[rgba(4,4,6,.55)] to-transparent" data-admin={isAdministrator(user) || undefined}>
      <div className="mx-auto px-2 sm:px-6 lg:px-8 xl:px-16 h-[72px] sm:h-[88px] lg:h-[112px] flex items-center justify-between gap-1 sm:gap-4">
        {/* Lado Esquerdo: Logo oficial NihongoClimb */}
        <Link href="/dashboard" className="flex items-center gap-3 group transition-transform hover:scale-[1.01]">
          <Image
            src="/images/logo-sun.png"
            alt="日"
            width={44}
            height={38}
            className="h-[44px] lg:h-[52px] w-auto object-contain select-none transition-transform group-hover:scale-105"
            priority
          />
          <span className="tracking-tight text-lg sm:text-[23px] font-normal text-white hidden sm:flex items-center gap-1.5">
            <BrandName />
          </span>
        </Link>

        {/* Navegação principal */}
        <nav className="flex items-center gap-2 min-[410px]:gap-3 sm:gap-5 xl:gap-8 2xl:gap-12 h-full" aria-label="Navegação principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={'badge' in item && item.badge ? `${item.label}, revisão pendente` : item.label}
                className={`relative flex items-center gap-3 h-full text-[15px] lg:text-[17px] font-normal transition-all duration-200 ${
                  isActive
                    ? 'text-[#D9383A]'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                <span className="relative inline-flex">
                  <Icon
                    className={`w-[22px] h-[22px] lg:w-[26px] lg:h-[26px] transition-colors ${
                      isActive ? 'text-[#e5484d]' : 'text-[#cfcac8]'
                    } ${item.isHome && isActive ? 'fill-current' : ''}`}
                    strokeWidth={isActive ? 2 : 1.75}
                  />
                  {'badge' in item && item.badge && (
                    <span data-testid="review-dot" aria-hidden="true" className="absolute -top-1 -right-1.5 w-[11px] h-[11px] rounded-full bg-[#ef4444] ring-2 ring-[#0b0a0c] shadow-[0_0_10px_rgba(239,68,68,.8)]" />
                  )}
                </span>
                <span className="hidden xl:inline">{item.label}</span>

                {/* Estado Ativo: Barra inferior de 2px com glow e animação suave */}
                {isActive && (
                  <>
                    <span className="absolute left-[-26px] right-[-26px] bottom-[26px] lg:bottom-[34px] h-[2px] bg-gradient-to-r from-transparent via-[#e5484d] to-transparent rounded-full shadow-[0_0_14px_rgba(229,72,77,0.75)] animate-underline" />
                  </>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Lado Direito: Avatar circular 36px com borda #52525B e ChevronDown */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <ActivityStreak/>
        <UserMenu user={user} onLogout={() => void handleLogout()}/>
        </div>
      </div>
    </header>
  );
}

'use client';
import { BrandName } from '@/components/ui/BrandName';
import { isAdministrator } from '@/lib/auth/admin';
import { ActivityStreak } from '@/components/profile/ActivityStreak';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { SessionUser } from '@/types';
import {
  House,
  BookOpen,
  Trophy,
  User,
  ChevronDown,
  LogOut,
  ShieldCheck,
  PenTool,
  Swords,
} from 'lucide-react';

interface NavbarProps {
  user: SessionUser;
  showActivity?: boolean;
}

export function Navbar({ user, showActivity = false }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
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

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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
    <header className="site-navbar sticky top-0 z-50 w-full bg-gradient-to-b from-[rgba(4,4,6,.92)] via-[rgba(4,4,6,.55)] to-transparent">
      <div className={`mx-auto sm:px-6 lg:px-8 xl:px-16 h-[72px] sm:h-[88px] lg:h-[112px] flex items-center justify-between ${showActivity ? 'px-2 gap-1 sm:gap-4' : 'px-4 gap-4'}`}>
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
        <nav className={`flex items-center ${showActivity ? 'gap-2 min-[370px]:gap-3' : 'gap-3'} sm:gap-5 xl:gap-8 2xl:gap-12 h-full`} aria-label="Navegação principal">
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
        {showActivity && <ActivityStreak/>}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 p-1 rounded-full hover:bg-white/5 transition-colors focus:outline-none"
            title="Menu do usuário"
          >
            <div className="relative w-11 h-11 lg:w-[52px] lg:h-[52px] rounded-full overflow-hidden border-2 border-[#4a3f43] bg-[#151619] shadow-sm">
              {user.avatar_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={user.avatar_url}
                  alt={user.display_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-white">
                  {(user.display_name || user.username || '?').slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#A1A1AA] transition-transform duration-200 ${
                dropdownOpen ? 'rotate-180 text-white' : ''
              }`}
            />
          </button>

          {/* Menu Dropdown */}
          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-52 bg-[#151619] border border-[#292B30] rounded-2xl p-2 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="px-3 py-2.5 border-b border-[#292B30]/60 mb-1">
                <p className="text-xs font-semibold text-[#E8E8E8] truncate">
                  {user.display_name}
                </p>
                <p className="text-[11px] text-[#777980] truncate">
                  @{user.username}
                </p>
              </div>

              <Link
                href="/profile"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#92949B] hover:text-[#E8E8E8] hover:bg-[#1D1F23] transition-colors"
              >
                <User className="w-4 h-4 text-[#85878D]" />
                Meu Perfil
              </Link>

              {isAdministrator(user) && (
                <Link
                  href="/admin"
                  onClick={() => setDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#EF4444] font-medium hover:text-white hover:bg-[#EF4444]/15 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-[#EF4444]" />
                  Painel Admin
                </Link>
              )}

              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#D15A61] hover:bg-[#B83C45]/10 transition-colors text-left"
              >
                <LogOut className="w-4 h-4 text-[#B83C45]" />
                Sair da conta
              </button>
            </div>
          )}
        </div>
        </div>
      </div>
    </header>
  );
}

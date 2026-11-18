'use client';

import Image from 'next/image';
import Link from 'next/link';
import { FocusBackLink } from '@/components/ui/FocusScreen';
import { UserMenu, useLogout } from '@/components/ui/user-menu/UserMenu';
import type { SessionUser } from '@/types';

export function KanaTypeHeader({ user }: { user: SessionUser }) {
  const logout = useLogout();
  return (
    <header className="kanatype-masthead">
      <div>
        <FocusBackLink href="/duels" label="Voltar aos duelos" />
        <Link href="/dashboard" aria-label="NihongoClimb, início">
          <Image src="/images/logo-sun.png" alt="" width={44} height={38} priority />
        </Link>
      </div>
      <UserMenu user={user} onLogout={() => void logout()} />
    </header>
  );
}

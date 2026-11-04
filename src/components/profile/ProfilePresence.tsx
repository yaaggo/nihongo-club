'use client';
import { useEffect, useState } from 'react';
export function ProfilePresence({ userId, initialOnline, owner }: { userId: string; initialOnline: boolean; owner: boolean }) {
  const [status, setStatus] = useState<'online' | 'offline' | 'unknown'>(initialOnline ? 'online' : 'offline');
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      if (document.visibilityState !== 'visible') return;
      try {
        if (owner) await fetch('/api/profile/presence', { method: 'POST', signal: controller.signal });
        const response = await fetch(`/api/profile/${userId}/presence`, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setStatus(data.online ? 'online' : 'offline');
      } catch { if (!controller.signal.aborted) setStatus('unknown'); }
    }
    void refresh(); const interval = setInterval(refresh, 45_000);
    document.addEventListener('visibilitychange', refresh);
    return () => { controller.abort(); clearInterval(interval); document.removeEventListener('visibilitychange', refresh); };
  }, [userId, owner]);
  return <span className="profile-presence" data-state={status}><i/>{status === 'online' ? 'Online' : status === 'offline' ? 'Offline' : 'Status indisponível'}</span>;
}

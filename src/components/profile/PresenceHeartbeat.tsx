'use client';
import { useEffect } from 'react';
export function PresenceHeartbeat() {
  useEffect(() => {
    const controller = new AbortController();
    const ping = () => { if (document.visibilityState === 'visible') void fetch('/api/profile/presence', { method: 'POST', signal: controller.signal }).catch(() => {}); };
    ping();
    const interval = setInterval(ping, 60_000);
    document.addEventListener('visibilitychange', ping);
    return () => { controller.abort(); clearInterval(interval); document.removeEventListener('visibilitychange', ping); };
  }, []);
  return null;
}

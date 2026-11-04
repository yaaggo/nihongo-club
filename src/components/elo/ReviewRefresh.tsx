'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export function ReviewRefresh({dueAt}:{dueAt:string|null}) {
  const router=useRouter();
  useEffect(() => {
    if (!dueAt) return;
    const delay=Date.parse(dueAt)-Date.now()+500;
    if (delay<=0) { router.refresh(); return; }
    const timer=setTimeout(() => router.refresh(),Math.min(delay,2147483647));
    const visible=() => {if(document.visibilityState==='visible' && Date.now()>=Date.parse(dueAt)) router.refresh();};
    document.addEventListener('visibilitychange',visible);
    return () => {clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};
  },[dueAt,router]);
  return null;
}

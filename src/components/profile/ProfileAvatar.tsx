'use client';
import { Avatar } from '@/components/ui/Avatar';

// Frames are independent from uploaded photos; future unlocks can extend this registry.
const frames: Record<string, string> = { crimson: 'profile-avatar-crimson' };
export function ProfileAvatar({ src, name, frame = 'crimson' }: { src?: string | null; name: string; frame?: string }) {
  return <div className={`profile-avatar-frame ${frames[frame] ?? frames.crimson}`} data-frame={frame}><Avatar src={src} name={name} size="xl" className="profile-large-avatar"/></div>;
}

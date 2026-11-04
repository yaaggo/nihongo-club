export const PROFILE_TIME_ZONE = 'America/Bahia';
export const DEFAULT_PROFILE_BANNER = '/images/profile-banner-default.webp';
export const PRESENCE_WINDOW_MS = 135_000;

export function activityDay(value: string | Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: PROFILE_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((item) => item.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
export function streakFromDays(days: string[], now = new Date()) {
  const today = activityDay(now);
  const dates = [...new Set(days.filter((day) => day <= today))].sort();
  const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86400000;
  let longest = 0, run = 0;
  for (let index = 0; index < dates.length; index++) {
    run = index && dayNumber(dates[index]) - dayNumber(dates[index - 1]) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  return { current: dates.length && dayNumber(today) - dayNumber(dates.at(-1)!) <= 1 ? run : 0, longest, today: dates.includes(today) };
}
export function isRecentlyOnline(lastSeen: string | null | undefined, now = Date.now()) {
  return !!lastSeen && now - Date.parse(lastSeen) >= 0 && now - Date.parse(lastSeen) <= PRESENCE_WINDOW_MS;
}

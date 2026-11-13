export type ActivityMetric = 'exercisesAttempted' | 'exercisesFinished' | 'duelsPlayed' | 'duelsWon' | 'duelsLost' | 'flashcardsAnswered' | 'flashcardsUnique' | 'flashcardRounds';

export type ActivityPoint = { day: string } & Record<ActivityMetric, number>;
export type ActivityWeekDay = { day: string; streak: number; today: boolean };
export type DashboardActivity = { streak: number; week: ActivityWeekDay[]; points: ActivityPoint[] };

const dayMs = 86_400_000;
const atMidnight = (day: string) => Date.parse(`${day}T00:00:00Z`);

export function shiftDay(day: string, offset: number) {
  return new Date(atMidnight(day) + offset * dayMs).toISOString().slice(0, 10);
}

export function flameLevel(streak: number) {
  if (streak >= 30) return 4;
  if (streak >= 15) return 3;
  if (streak >= 7) return 2;
  return streak > 0 ? 1 : 0;
}

export function dashboardActivity(today: string, activeDays: string[], points: ActivityPoint[]): DashboardActivity {
  const days = [...new Set(activeDays.filter(day => day <= today))].sort();
  const lengths = new Map<string, number>();
  for (const day of days) lengths.set(day, (lengths.get(shiftDay(day, -1)) ?? 0) + 1);
  const sunday = shiftDay(today, -new Date(atMidnight(today)).getUTCDay());
  const firstRecordedPoint = points.find(({ day, ...counts }) =>
    day <= today && Object.values(counts).some(count => count > 0));
  const firstActiveDay = days[0];
  const firstRecordedDay = firstRecordedPoint?.day;
  const firstDay = firstActiveDay && (!firstRecordedDay || firstActiveDay < firstRecordedDay)
    ? firstActiveDay
    : firstRecordedDay;
  return {
    streak: lengths.get(today) ?? lengths.get(shiftDay(today, -1)) ?? 0,
    week: Array.from({ length: 7 }, (_, offset) => {
      const day = shiftDay(sunday, offset);
      return { day, streak: lengths.get(day) ?? 0, today: day === today };
    }),
    points: firstDay ? points.filter(({ day }) => day >= firstDay && day <= today) : [],
  };
}

export function emptyActivityPoint(day: string): ActivityPoint {
  return { day, exercisesAttempted: 0, exercisesFinished: 0, duelsPlayed: 0, duelsWon: 0, duelsLost: 0, flashcardsAnswered: 0, flashcardsUnique: 0, flashcardRounds: 0 };
}

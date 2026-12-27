import {
  type AbandonedPlayAttempt,
  getAbandonedPlayAttempts,
  type PlayAttempt,
} from "@pa-zzle/shared/records/play-attempt";
import {
  CLOCK_SKEW_ALLOWANCE_MS,
  type PlayRecord,
} from "@pa-zzle/shared/records/play-record";

export type PlayTimelineEntry =
  | { kind: "cleared"; playedAt: number; record: PlayRecord }
  | { kind: "abandoned"; playedAt: number; attempt: AbandonedPlayAttempt };

export type PlayTimelineDay = {
  dayStart: number;
  newestFirstEntries: readonly PlayTimelineEntry[];
};

export type PlayAmountLevel = 0 | 1 | 2 | 3;

export type PlayCalendarDay = {
  dayStart: number;
  level: PlayAmountLevel | null;
};

export type PlayCalendarWeek = readonly PlayCalendarDay[];

export const PLAY_CALENDAR_WEEK_COUNT = 13;

const DAYS_PER_WEEK = 7;

const playAmountLevelMinimums = [
  { level: 3, minimum: 6 },
  { level: 2, minimum: 3 },
  { level: 1, minimum: 1 },
] as const satisfies readonly { level: PlayAmountLevel; minimum: number }[];

export function listPlayTimelineEntries(
  records: readonly PlayRecord[],
  attempts: readonly PlayAttempt[],
): PlayTimelineEntry[] {
  const entries: PlayTimelineEntry[] = [
    ...records.map((record) => ({
      kind: "cleared" as const,
      playedAt: record.completedAt,
      record,
    })),
    ...getAbandonedPlayAttempts(attempts, records).map((attempt) => ({
      kind: "abandoned" as const,
      playedAt: attempt.abandonment.abandonedAt,
      attempt,
    })),
  ];
  return entries.sort((left, right) => right.playedAt - left.playedAt);
}

export function getDayStart(time: number): number {
  const date = new Date(time);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

export function groupPlayTimelineByDay(
  entries: readonly PlayTimelineEntry[],
): PlayTimelineDay[] {
  const days: { dayStart: number; newestFirstEntries: PlayTimelineEntry[] }[] =
    [];
  for (const entry of entries) {
    const dayStart = getDayStart(entry.playedAt);
    const lastDay = days.at(-1);
    if (lastDay?.dayStart === dayStart) {
      lastDay.newestFirstEntries.push(entry);
    } else {
      days.push({ dayStart, newestFirstEntries: [entry] });
    }
  }
  return days;
}

export function getPlayAmountLevel(playCount: number): PlayAmountLevel {
  return (
    playAmountLevelMinimums.find(({ minimum }) => playCount >= minimum)
      ?.level ?? 0
  );
}

function addDays(dayStart: number, days: number): number {
  const date = new Date(dayStart);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
  ).getTime();
}

export function createPlayCalendar(
  newestFirstEntries: readonly PlayTimelineEntry[],
  now: number,
  weekCount: number = PLAY_CALENDAR_WEEK_COUNT,
): PlayCalendarWeek[] {
  const today = getDayStart(now);
  const firstDay = addDays(
    today,
    -new Date(today).getDay() - (weekCount - 1) * DAYS_PER_WEEK,
  );
  const playCounts = new Map<number, number>();
  for (const { playedAt } of newestFirstEntries) {
    if (playedAt < firstDay) {
      // 新しい順なので、ここから先はカレンダーより前の日だけになる。
      break;
    }
    if (playedAt > now + CLOCK_SKEW_ALLOWANCE_MS) {
      continue;
    }
    const dayStart = Math.min(getDayStart(playedAt), today);
    playCounts.set(dayStart, (playCounts.get(dayStart) ?? 0) + 1);
  }

  return Array.from({ length: weekCount }, (_, weekIndex) =>
    Array.from({ length: DAYS_PER_WEEK }, (_, dayIndex) => {
      const dayStart = addDays(firstDay, weekIndex * DAYS_PER_WEEK + dayIndex);
      return {
        dayStart,
        level:
          dayStart > today
            ? null
            : getPlayAmountLevel(playCounts.get(dayStart) ?? 0),
      };
    }),
  );
}

import type {
  PlayAmountLevel,
  PlayCalendarWeek,
} from "@/features/records/play-timeline";

const DAYS_PER_WEEK = 7;

export function arrangePlayCalendarAmounts(
  oldestFirstWeeks: readonly PlayCalendarWeek[],
): PlayAmountLevel[] {
  // 台紙の形を保つため、まだ来ていない日も空き枠にする。
  return Array.from({ length: DAYS_PER_WEEK }, (_, day) =>
    oldestFirstWeeks.map((week) => week[day]?.level ?? 0),
  ).flat();
}

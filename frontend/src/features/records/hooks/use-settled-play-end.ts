import { useEffect, useMemo } from "react";

import {
  runPlayClock,
  settlePlayEnd,
  type TimedPlay,
} from "@/features/records/play-clock";

/** 遊んでいる間に端末の時計が戻っても、開始と経過時間に合う、終えた時刻を返す。 */
export function useSettledPlayEnd(
  { gameId, startedAt, pausedMs }: TimedPlay,
  completedAt: number | null,
): number | null {
  const finished = completedAt !== null;
  useEffect(
    () =>
      finished ? undefined : runPlayClock({ gameId, startedAt, pausedMs }),
    [gameId, startedAt, pausedMs, finished],
  );
  return useMemo(
    () =>
      completedAt === null
        ? null
        : settlePlayEnd({ gameId, startedAt }, completedAt),
    [gameId, startedAt, completedAt],
  );
}

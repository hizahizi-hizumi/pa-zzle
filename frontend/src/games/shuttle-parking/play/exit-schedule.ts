import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";

export type ShuttleParkingExitedOperation = Extract<
  ShuttleParkingOperation,
  { type: "exited" }
>;

/** 1回の出庫を見せる時刻。 */
export type ShuttleParkingScheduledExit = {
  operation: ShuttleParkingExitedOperation;
  /** `timeline.frames` のそれぞれが始まる時刻と、最後に全体が終わる時刻（`Date.now()`）。 */
  times: readonly number[];
};

/** 次の車が待機枠に着く（`SHUTTLE_PARKING_EXIT_MS`）より前に、前の車の乗車と出発を見せ終える長さ。 */
export const SHUTTLE_PARKING_CATCH_UP_MS = 300;

function getEndTime({ times }: ShuttleParkingScheduledExit): number {
  return times.at(-1)!;
}

function createScheduledExit(
  operation: ShuttleParkingExitedOperation,
): ShuttleParkingScheduledExit {
  const { frames, durationMs } = operation.timeline;
  return {
    operation,
    times: [...frames.map(({ atMs }) => atMs), durationMs].map(
      (atMs) => operation.startedAt + atMs,
    ),
  };
}

/** 見せ終えていない出庫を残したまま、新しい操作を加える。残りは順番を保って早送りする。 */
export function addToShuttleParkingExitSchedule(
  schedule: readonly ShuttleParkingScheduledExit[],
  operation: ShuttleParkingOperation | null,
): readonly ShuttleParkingScheduledExit[] {
  if (operation === null) return [];
  if (operation.type === "blocked") return schedule;
  const now = operation.startedAt;
  const unfinished = schedule.filter(
    (exit) => exit.times[0]! <= now && getEndTime(exit) > now,
  );
  const remainingMs = Math.max(0, ...unfinished.map(getEndTime)) - now;
  const ratio = Math.min(1, SHUTTLE_PARKING_CATCH_UP_MS / remainingMs);
  return [
    ...unfinished.map((exit) => ({
      ...exit,
      times: exit.times.map((time) =>
        time > now ? now + (time - now) * ratio : time,
      ),
    })),
    createScheduledExit(operation),
  ];
}

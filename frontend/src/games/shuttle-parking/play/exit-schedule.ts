import { SHUTTLE_PARKING_BOARD_DELAY_MS } from "@/games/shuttle-parking/play/exit-timeline";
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

/** 続けて出したとき、見せ終えていない乗車と出発を早送りする長さ。次の車には、その後に人を乗せる。 */
export const SHUTTLE_PARKING_CATCH_UP_MS = 500;
/** 終わりの時刻に鳴らす音のタイマーが遅れても、次に出した車で消さないための余り。 */
const LATE_TIMER_GRACE_MS = 100;

export function getShuttleParkingExitEndTime({
  times,
}: ShuttleParkingScheduledExit): number {
  return times.at(-1)!;
}

/** 車が待機枠に入ってから、最初の人が乗るまで。誰も乗らないときも、どの枠に入ったかを見せる間は取る。 */
export function getShuttleParkingArrivalMs({
  times,
}: ShuttleParkingScheduledExit): number {
  return Math.max(SHUTTLE_PARKING_BOARD_DELAY_MS, times[1]! - times[0]!);
}

/** 車はすぐ待機枠に入れ、人を乗せるのは、前の車を見せ終えてからにする。 */
function createScheduledExit(
  operation: ShuttleParkingExitedOperation,
  previousEndTime: number,
): ShuttleParkingScheduledExit {
  const { startedAt, timeline } = operation;
  const [, ...boardings] = timeline.frames;
  return {
    operation,
    times: [
      startedAt,
      ...boardings.map(({ atMs }) => previousEndTime + atMs),
      previousEndTime + timeline.durationMs,
    ],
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
    (exit) =>
      exit.times[0]! <= now &&
      getShuttleParkingExitEndTime(exit) + LATE_TIMER_GRACE_MS > now,
  );
  const remainingMs =
    Math.max(0, ...unfinished.map(getShuttleParkingExitEndTime)) - now;
  const ratio =
    remainingMs > SHUTTLE_PARKING_CATCH_UP_MS
      ? SHUTTLE_PARKING_CATCH_UP_MS / remainingMs
      : 1;
  const shortened = unfinished.map((exit) => ({
    ...exit,
    times: exit.times.map((time) =>
      time > now ? now + (time - now) * ratio : time,
    ),
  }));
  return [
    ...shortened,
    createScheduledExit(
      operation,
      Math.max(now, ...shortened.map(getShuttleParkingExitEndTime)),
    ),
  ];
}

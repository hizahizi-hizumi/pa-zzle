import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import type {
  ShuttleParkingBoardingEvent,
  ShuttleParkingState,
  ShuttleParkingWaitingCar,
} from "@/games/shuttle-parking/puzzle/rules";

/** 駐車場の外周を通って待機枠に着くまで。 */
export const SHUTTLE_PARKING_EXIT_MS = 420;
/** 1手で何人も乗ることがあるので、追える範囲で短くする。 */
export const SHUTTLE_PARKING_BOARD_MS = 170;
export const SHUTTLE_PARKING_DEPART_MS = 380;

export type ShuttleParkingExitFrame = {
  atMs: number;
  waitingCars: readonly ShuttleParkingWaitingCar[];
  boardedCount: number;
  /** この時点から待機枠を出ていき、次の時点で消える車。 */
  departingCarId: ShuttleParkingCarId | null;
};

/** 早送りしないときの時刻。実際に見せて鳴らす時刻は `exit-schedule.ts` が決める。 */
export type ShuttleParkingExitTimeline = {
  /** 出す前、待機枠に着いた時、その後は乗車1人ごとと、出発1台の始まりと終わりごとに並べる。 */
  frames: readonly ShuttleParkingExitFrame[];
  durationMs: number;
};

export function createShuttleParkingExitTimeline(
  before: ShuttleParkingState,
  carId: ShuttleParkingCarId,
  events: readonly ShuttleParkingBoardingEvent[],
): ShuttleParkingExitTimeline {
  const frames: ShuttleParkingExitFrame[] = [
    {
      atMs: 0,
      waitingCars: before.waitingCars,
      boardedCount: before.boardedCount,
      departingCarId: null,
    },
  ];
  let waitingCars: readonly ShuttleParkingWaitingCar[] = [
    ...before.waitingCars,
    { carId, seatedCount: 0 },
  ];
  let boardedCount = before.boardedCount;
  let atMs = SHUTTLE_PARKING_EXIT_MS;
  frames.push({ atMs, waitingCars, boardedCount, departingCarId: null });

  for (const event of events) {
    if (event.type === "boarded") {
      atMs += SHUTTLE_PARKING_BOARD_MS;
      waitingCars = waitingCars.map((car) =>
        car.carId === event.carId
          ? { ...car, seatedCount: car.seatedCount + 1 }
          : car,
      );
      boardedCount = event.passengerIndex + 1;
      frames.push({ atMs, waitingCars, boardedCount, departingCarId: null });
    } else {
      frames.push({
        atMs,
        waitingCars,
        boardedCount,
        departingCarId: event.carId,
      });
      atMs += SHUTTLE_PARKING_DEPART_MS;
      waitingCars = waitingCars.filter((car) => car.carId !== event.carId);
      frames.push({ atMs, waitingCars, boardedCount, departingCarId: null });
    }
  }
  return { frames, durationMs: atMs };
}

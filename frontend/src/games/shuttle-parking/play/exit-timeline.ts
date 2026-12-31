import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import type {
  ShuttleParkingBoardingEvent,
  ShuttleParkingState,
  ShuttleParkingWaitingCar,
} from "@/games/shuttle-parking/puzzle/rules";

/** 車が待機枠に入ってから、最初の人が乗るまで。どの車がどの枠に入ったかを見せる間を取る。 */
export const SHUTTLE_PARKING_BOARD_DELAY_MS = 600;
/** 列の先頭から1人ずつ乗る間隔。 */
export const SHUTTLE_PARKING_BOARD_INTERVAL_MS = 120;
/** 満席になった車を見せてから、待機枠から消すまで。 */
export const SHUTTLE_PARKING_DEPART_DELAY_MS = 420;
/** 満席の車が消えてから、残りの車が詰まり、次の人が乗るまで。 */
export const SHUTTLE_PARKING_NEXT_BOARD_DELAY_MS = 440;

export type ShuttleParkingExitFrame = {
  atMs: number;
  waitingCars: readonly ShuttleParkingWaitingCar[];
  boardedCount: number;
};

/** 早送りしないときの時刻。実際に見せて鳴らす時刻は `exit-schedule.ts` が決める。 */
export type ShuttleParkingExitTimeline = {
  /** 出した車が待機枠に入った姿から、人が1人乗るたびと車が1台出発するたびに並べる。 */
  frames: readonly ShuttleParkingExitFrame[];
  durationMs: number;
};

export function createShuttleParkingExitTimeline(
  before: ShuttleParkingState,
  carId: ShuttleParkingCarId,
  events: readonly ShuttleParkingBoardingEvent[],
): ShuttleParkingExitTimeline {
  let last: ShuttleParkingExitFrame = {
    atMs: 0,
    waitingCars: [...before.waitingCars, { carId, seatedCount: 0 }],
    boardedCount: before.boardedCount,
  };
  const frames = [last];
  let boardDelayMs = SHUTTLE_PARKING_BOARD_DELAY_MS;
  for (const event of events) {
    if (event.type === "boarded") {
      last = {
        atMs: last.atMs + boardDelayMs,
        waitingCars: last.waitingCars.map((car) =>
          car.carId === event.carId
            ? { ...car, seatedCount: car.seatedCount + 1 }
            : car,
        ),
        boardedCount: event.passengerIndex + 1,
      };
      boardDelayMs = SHUTTLE_PARKING_BOARD_INTERVAL_MS;
    } else {
      last = {
        ...last,
        atMs: last.atMs + SHUTTLE_PARKING_DEPART_DELAY_MS,
        waitingCars: last.waitingCars.filter(
          (car) => car.carId !== event.carId,
        ),
      };
      boardDelayMs = SHUTTLE_PARKING_NEXT_BOARD_DELAY_MS;
    }
    frames.push(last);
  }
  return { frames, durationMs: last.atMs };
}

export function isShuttleParkingDeparture(
  previous: ShuttleParkingExitFrame | undefined,
  frame: ShuttleParkingExitFrame,
): boolean {
  return (
    previous !== undefined &&
    frame.waitingCars.length < previous.waitingCars.length
  );
}

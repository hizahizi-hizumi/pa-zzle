import type {
  ShuttleParkingExitFrame,
  ShuttleParkingExitTimeline,
} from "@/games/shuttle-parking/play/exit-timeline";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";

/** ある時点から次の時点までに、離れた場所へ移るもの。 */
export type ShuttleParkingExitMotion = {
  startMs: number;
  durationMs: number;
} & (
  | { type: "driving"; carId: ShuttleParkingCarId; bayIndex: number }
  | {
      type: "boarding";
      passengerIndex: number;
      carId: ShuttleParkingCarId;
      bayIndex: number;
      seat: number;
    }
);

export function findShuttleParkingExitMotion(
  timeline: ShuttleParkingExitTimeline,
  frame: ShuttleParkingExitFrame,
): ShuttleParkingExitMotion | null {
  const next = timeline.frames[timeline.frames.indexOf(frame) + 1];
  if (!next) return null;
  const span = { startMs: frame.atMs, durationMs: next.atMs - frame.atMs };
  if (span.durationMs <= 0) return null;
  if (next.waitingCars.length > frame.waitingCars.length) {
    const bayIndex = frame.waitingCars.length;
    return {
      ...span,
      type: "driving",
      carId: next.waitingCars[bayIndex]!.carId,
      bayIndex,
    };
  }
  if (next.boardedCount > frame.boardedCount) {
    const bayIndex = frame.waitingCars.findIndex(
      ({ seatedCount }, index) =>
        next.waitingCars[index]!.seatedCount > seatedCount,
    );
    const { carId, seatedCount } = frame.waitingCars[bayIndex]!;
    return {
      ...span,
      type: "boarding",
      passengerIndex: frame.boardedCount,
      carId,
      bayIndex,
      seat: seatedCount,
    };
  }
  return null;
}

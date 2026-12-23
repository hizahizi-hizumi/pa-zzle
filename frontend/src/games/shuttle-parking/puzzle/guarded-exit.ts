import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import {
  exitShuttleParkingCar,
  isShuttleParkingCleared,
  listShuttleParkingExitableCarIds,
  type ShuttleParkingExit,
  type ShuttleParkingExitBlock,
  type ShuttleParkingPuzzle,
  type ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";

export type ShuttleParkingGuardedExitBlock =
  | Exclude<ShuttleParkingExitBlock, { reason: "bays-full" }>
  | { reason: "dead-end" };

export type ShuttleParkingGuardedExit =
  | Exclude<ShuttleParkingExit, { outcome: "blocked" }>
  | ({ outcome: "blocked" } & ShuttleParkingGuardedExitBlock);

function isOpenAfterExit(
  puzzle: ShuttleParkingPuzzle,
  state: ShuttleParkingState,
): boolean {
  return (
    isShuttleParkingCleared(puzzle, state) ||
    state.waitingCars.length < puzzle.bayCount
  );
}

function hasExitKeepingBayOpen(
  puzzle: ShuttleParkingPuzzle,
  state: ShuttleParkingState,
): boolean {
  return listShuttleParkingExitableCarIds(puzzle, state).some((carId) => {
    const exit = exitShuttleParkingCar(puzzle, state, carId);
    return exit.outcome === "exited" && isOpenAfterExit(puzzle, exit.state);
  });
}

/**
 * 次に枠を空けられる車が残る車だけを出すので、待機枠が全部埋まった盤面にはならない。
 *
 * 難易度の分析（`difficulty-analysis.ts` の `isPlayable`）も同じ決まりで盤面をつなぐので、変えるときは両方をそろえる。
 */
export function exitShuttleParkingCarGuarded(
  puzzle: ShuttleParkingPuzzle,
  state: ShuttleParkingState,
  carId: ShuttleParkingCarId,
): ShuttleParkingGuardedExit {
  const exit = exitShuttleParkingCar(puzzle, state, carId);
  if (
    exit.outcome === "exited" &&
    !isShuttleParkingCleared(puzzle, exit.state) &&
    !hasExitKeepingBayOpen(puzzle, exit.state)
  ) {
    return { outcome: "blocked", reason: "dead-end" };
  }
  if (exit.outcome === "blocked" && exit.reason === "bays-full") {
    throw new Error("Shuttle parking bays must never be full");
  }
  return exit;
}

export function isShuttleParkingGuardedStuck(
  puzzle: ShuttleParkingPuzzle,
  state: ShuttleParkingState,
): boolean {
  return (
    !isShuttleParkingCleared(puzzle, state) &&
    listShuttleParkingExitableCarIds(puzzle, state).every(
      (carId) =>
        exitShuttleParkingCarGuarded(puzzle, state, carId).outcome !== "exited",
    )
  );
}

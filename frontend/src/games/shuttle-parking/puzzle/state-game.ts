import {
  listShuttleParkingCarCells,
  listShuttleParkingCarExitSides,
  listShuttleParkingPathCells,
} from "@/games/shuttle-parking/puzzle/lot";
import type {
  ShuttleParkingPuzzle,
  ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";

type WaitingCar = readonly [carId: number, seatedCount: number];

export type SearchState = {
  /** 駐車場に残る車の番号のビットを立てる。車は32台までなので、32ビットの整数に収まる。 */
  readonly parked: number;
  readonly waiting: readonly WaitingCar[];
  readonly boardedCount: number;
};

/** `[車の番号][進路]` に、その進路を塞ぐ車の番号のビットを立てて持つ。 */
export function createPathMasks({ lot }: ShuttleParkingPuzzle): number[][] {
  const owners = new Map<string, number>();
  lot.cars.forEach((car, carId) => {
    for (const { row, column } of listShuttleParkingCarCells(car)) {
      owners.set(`${row}:${column}`, carId);
    }
  });
  return lot.cars.map((car) =>
    listShuttleParkingCarExitSides(lot, car).map((side) =>
      listShuttleParkingPathCells(lot, car, side).reduce(
        (mask, { row, column }) => {
          const owner = owners.get(`${row}:${column}`);
          return owner === undefined ? mask : mask | (1 << owner);
        },
        0,
      ),
    ),
  );
}

/** 盤面を大量にたどるための、`rules.ts` と同じ決まりの速い状態遷移。 */
export class StateGame {
  readonly start: SearchState;
  readonly #puzzle: ShuttleParkingPuzzle;
  readonly #pathMasks: readonly (readonly number[])[];

  constructor(puzzle: ShuttleParkingPuzzle) {
    this.#puzzle = puzzle;
    this.#pathMasks = createPathMasks(puzzle);
    this.start = this.fromPuzzleState({
      parkedCarIds: puzzle.lot.cars.map((_, carId) => carId),
      waitingCars: [],
      boardedCount: 0,
    });
  }

  fromPuzzleState(state: ShuttleParkingState): SearchState {
    return {
      parked: state.parkedCarIds.reduce(
        (mask, carId) => mask | (1 << carId),
        0,
      ),
      waiting: state.waitingCars.map(({ carId, seatedCount }) => [
        carId,
        seatedCount,
      ]),
      boardedCount: state.boardedCount,
    };
  }

  /** 待機車は、色の中の入った順だけが先の展開を変えるので、ほかの違いは同じキーにする。 */
  createKey({ parked, waiting }: SearchState): string {
    const { cars } = this.#puzzle.lot;
    const waitingKey = waiting
      .map(([carId, seatedCount]) => {
        const { color, capacity } = cars[carId]!;
        return `${color}${capacity}${seatedCount}`;
      })
      .sort((a, b) => (a[0]! < b[0]! ? -1 : a[0]! > b[0]! ? 1 : 0))
      .join("");
    return `${parked}|${waitingKey}`;
  }

  isCleared({ parked, waiting }: SearchState): boolean {
    return parked === 0 && waiting.length === 0;
  }

  listExitableCarIds({ parked, waiting }: SearchState): number[] {
    if (waiting.length >= this.#puzzle.bayCount) return [];
    const carIds: number[] = [];
    this.#pathMasks.forEach((paths, carId) => {
      if (parked & (1 << carId) && paths.some((path) => !(path & parked))) {
        carIds.push(carId);
      }
    });
    return carIds;
  }

  exit(state: SearchState, carId: number): SearchState {
    const { lot, passengers } = this.#puzzle;
    const waiting: [number, number][] = state.waiting.map(([id, seated]) => [
      id,
      seated,
    ]);
    waiting.push([carId, 0]);
    let boardedCount = state.boardedCount;
    while (boardedCount < passengers.length) {
      const index = waiting.findIndex(
        ([id]) => lot.cars[id]!.color === passengers[boardedCount],
      );
      const car = waiting[index];
      if (!car) break;
      car[1] += 1;
      boardedCount += 1;
      if (car[1] === lot.cars[car[0]]!.capacity) waiting.splice(index, 1);
    }
    return { parked: state.parked & ~(1 << carId), waiting, boardedCount };
  }
}

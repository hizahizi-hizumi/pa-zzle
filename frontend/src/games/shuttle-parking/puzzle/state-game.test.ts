import type { ShuttleParkingCar } from "@/games/shuttle-parking/puzzle/lot";
import {
  createShuttleParkingInitialState,
  exitShuttleParkingCar,
  listShuttleParkingExitableCarIds,
  type ShuttleParkingPuzzle,
} from "@/games/shuttle-parking/puzzle/rules";
import { StateGame } from "@/games/shuttle-parking/puzzle/state-game";

const LANES = 8;
const CARS_PER_LANE = 4;

/**
 * 8×8 の各列に、上へ出る2人乗りを4台ずつ縦に並べた32台の駐車場。同じ列では上の車から出る。
 * 右端の列だけ番号を下から付け、いちばん番号の大きい車31が、同じ列の車を塞ぐようにする。
 */
const cars = Array.from(
  { length: LANES * CARS_PER_LANE },
  (_, carId): ShuttleParkingCar => {
    const lane = Math.floor(carId / CARS_PER_LANE);
    const order = carId % CARS_PER_LANE;
    return {
      row: (lane === LANES - 1 ? CARS_PER_LANE - 1 - order : order) * 2,
      column: lane,
      orientation: "vertical",
      capacity: 2,
      color: lane % 2 === 0 ? "a" : "b",
    };
  },
);

function createPuzzle(lotCars: readonly ShuttleParkingCar[]) {
  return {
    lot: { size: LANES, openSides: ["top"], cars: lotCars },
    passengers: lotCars.flatMap(({ color }) => [color, color]).reverse(),
    bayCount: 4,
  } satisfies ShuttleParkingPuzzle;
}

describe("StateGame", () => {
  test.each([
    ["車31が前を塞ぐ", createPuzzle(cars)],
    ["車31が前を塞がれる", createPuzzle([...cars].reverse())],
  ])("%s32台の駐車場を、最後までルールどおりに進めること", (_, puzzle) => {
    const game = new StateGame(puzzle);
    let state = createShuttleParkingInitialState(puzzle);
    let searched = game.start;
    const mismatches: number[] = [];
    while (state.parkedCarIds.length > 0) {
      const carIds = listShuttleParkingExitableCarIds(puzzle, state);
      if (game.listExitableCarIds(searched).join() !== carIds.join()) {
        mismatches.push(state.parkedCarIds.length);
      }
      const carId =
        carIds.find(
          (id) =>
            puzzle.lot.cars[id]?.color ===
            puzzle.passengers[state.boardedCount],
        ) ?? carIds[0]!;
      const exit = exitShuttleParkingCar(puzzle, state, carId);
      if (exit.outcome !== "exited") throw new Error(`car ${carId} must exit`);
      state = exit.state;
      searched = game.exit(searched, carId);
      if (
        JSON.stringify(searched) !== JSON.stringify(game.fromPuzzleState(state))
      ) {
        mismatches.push(state.parkedCarIds.length);
      }
    }

    expect(mismatches).toEqual([]);
    expect(game.isCleared(searched)).toBe(true);
  });
});

import {
  exitShuttleParkingCarGuarded,
  isShuttleParkingGuardedStuck,
} from "@/games/shuttle-parking/puzzle/guarded-exit";
import type {
  ShuttleParkingCar,
  ShuttleParkingColor,
} from "@/games/shuttle-parking/puzzle/lot";
import {
  createShuttleParkingInitialState,
  type ShuttleParkingPuzzle,
} from "@/games/shuttle-parking/puzzle/rules";

/** 互いに塞がない縦の2人乗りを、色の順に左から並べる。 */
function createOpenPuzzle(
  carColors: readonly ShuttleParkingColor[],
  passengers: readonly ShuttleParkingColor[],
  bayCount: number,
): ShuttleParkingPuzzle {
  const cars = carColors.map(
    (color, column): ShuttleParkingCar => ({
      row: 0,
      column,
      orientation: "vertical",
      capacity: 2,
      color,
    }),
  );
  return { lot: { size: 4, openSides: ["top"], cars }, passengers, bayCount };
}

describe("exitShuttleParkingCarGuarded", () => {
  const puzzle = createOpenPuzzle(["a", "b"], ["a", "a", "b", "b"], 1);
  const state = createShuttleParkingInitialState(puzzle);

  test("出すと誰も乗れずに待機枠が全部埋まる車は、出させないこと", () => {
    const exit = exitShuttleParkingCarGuarded(puzzle, state, 1);

    expect(exit).toEqual({ outcome: "blocked", reason: "dead-end" });
  });

  test("先頭の乗客が乗って枠が空く車は、出させること", () => {
    const exit = exitShuttleParkingCarGuarded(puzzle, state, 0);

    expect(exit).toMatchObject({
      outcome: "exited",
      state: { parkedCarIds: [1], waitingCars: [], boardedCount: 2 },
    });
  });
});

describe("isShuttleParkingGuardedStuck", () => {
  test("出せる車がある盤面は、手詰まりとしないこと", () => {
    const puzzle = createOpenPuzzle(["a", "b"], ["a", "a", "b", "b"], 1);

    const isStuck = isShuttleParkingGuardedStuck(
      puzzle,
      createShuttleParkingInitialState(puzzle),
    );

    expect(isStuck).toBe(false);
  });

  test("進路の空いた車が、どれも出させない車だけの盤面は、手詰まりとすること", () => {
    const puzzle = createOpenPuzzle(["b", "c"], ["a", "a"], 1);

    const isStuck = isShuttleParkingGuardedStuck(
      puzzle,
      createShuttleParkingInitialState(puzzle),
    );

    expect(isStuck).toBe(true);
  });
});

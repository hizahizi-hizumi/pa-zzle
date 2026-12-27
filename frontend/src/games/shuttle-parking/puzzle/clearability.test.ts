import { createShuttleParkingClearability } from "@/games/shuttle-parking/puzzle/clearability";
import type {
  ShuttleParkingCapacity,
  ShuttleParkingCar,
  ShuttleParkingColor,
} from "@/games/shuttle-parking/puzzle/lot";
import {
  createShuttleParkingInitialState,
  exitShuttleParkingCar,
  isShuttleParkingCleared,
  listShuttleParkingExitableCarIds,
  type ShuttleParkingPuzzle,
  type ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";

function createRuleStateKey(state: ShuttleParkingState): string {
  const waiting = state.waitingCars
    .map(({ carId, seatedCount }) => `${carId}.${seatedCount}`)
    .join(",");
  return `${state.parkedCarIds.join(",")}|${waiting}`;
}

/** 状態をまとめて数える判定とは別に、ルールだけで求め直す。 */
function createRuleJudge(
  puzzle: ShuttleParkingPuzzle,
): (state: ShuttleParkingState) => boolean {
  const known = new Map<string, boolean>();
  return function canClearByRules(state): boolean {
    if (isShuttleParkingCleared(puzzle, state)) return true;
    const key = createRuleStateKey(state);
    const cached = known.get(key);
    if (cached !== undefined) return cached;
    const canClear = listShuttleParkingExitableCarIds(puzzle, state).some(
      (carId) => {
        const exit = exitShuttleParkingCar(puzzle, state, carId);
        return exit.outcome === "exited" && canClearByRules(exit.state);
      },
    );
    known.set(key, canClear);
    return canClear;
  };
}

function listRuleStates(puzzle: ShuttleParkingPuzzle): ShuttleParkingState[] {
  const initial = createShuttleParkingInitialState(puzzle);
  const seen = new Map([[createRuleStateKey(initial), initial]]);
  const pending = [initial];
  while (pending.length > 0) {
    const state = pending.pop()!;
    for (const carId of listShuttleParkingExitableCarIds(puzzle, state)) {
      const exit = exitShuttleParkingCar(puzzle, state, carId);
      if (exit.outcome !== "exited") continue;
      const key = createRuleStateKey(exit.state);
      if (seen.has(key)) continue;
      seen.set(key, exit.state);
      pending.push(exit.state);
    }
  }
  return [...seen.values()];
}

/** 車は「行・列・向き・定員・色」の5文字ずつ、乗客は先頭からの色。上と右が開き、待機枠は4つ。 */
function createPuzzle(
  size: number,
  carCodes: string,
  passengers: string,
): ShuttleParkingPuzzle {
  const cars = (carCodes.match(/.{5}/g) ?? []).map(
    ([row, column, orientation, capacity, color]): ShuttleParkingCar => ({
      row: Number(row),
      column: Number(column),
      orientation: orientation === "h" ? "horizontal" : "vertical",
      capacity: Number(capacity) as ShuttleParkingCapacity,
      color: color as ShuttleParkingColor,
    }),
  );
  return {
    lot: { size, openSides: ["top", "right"], cars },
    passengers: Array.from(passengers) as ShuttleParkingColor[],
    bayCount: 4,
  };
}

const lotPuzzles = [
  createPuzzle(
    7,
    "04v3c06v4c10h2a20h3b23v2b25v2c40h2a42h3a45h2a50h2b55v2b60h2c",
    "cbbbbcbaaccccaacccccbbbbaaaaa",
  ),
  createPuzzle(
    7,
    "03v3a05v4b10v2a11h2c16v3b31h2b33v2a34v4b40v2a46v3c60h2c",
    "bbbaacccccaaaaabbbbbbbbccaabb",
  ),
  createPuzzle(
    8,
    "01v2d02h2a06v4a13h3c17v3c20h3b23h2b31v2a32h4c42h3b47v2a51v3d52h2d56v3b",
    "ddcccabaaaaabbbaabbbbdddbddaacbccbcccc",
  ),
];

describe("createShuttleParkingClearability", () => {
  // 4×4、上だけが開いている。車0（a）が車1（b）を塞ぐ。
  const puzzle: ShuttleParkingPuzzle = {
    lot: {
      size: 4,
      openSides: ["top"],
      cars: [
        { row: 0, column: 0, orientation: "vertical", capacity: 2, color: "a" },
        { row: 2, column: 0, orientation: "vertical", capacity: 2, color: "b" },
        { row: 0, column: 2, orientation: "vertical", capacity: 2, color: "b" },
      ],
    },
    passengers: ["b", "a", "b", "a", "b", "b"],
    bayCount: 2,
  };
  const { canClear } = createShuttleParkingClearability(puzzle);

  test("最初の盤面から解けること", () => {
    const clearable = canClear(createShuttleParkingInitialState(puzzle));

    expect(clearable).toBe(true);
  });

  test("車10台以上の問題のどの状態でも、ルールだけでたどった判定と一致すること", () => {
    const mismatches = lotPuzzles.flatMap((lotPuzzle) => {
      const judge = createShuttleParkingClearability(lotPuzzle);
      const canClearByRules = createRuleJudge(lotPuzzle);
      return listRuleStates(lotPuzzle).filter(
        (state) => judge.canClear(state) !== canClearByRules(state),
      );
    });

    expect(mismatches).toEqual([]);
  });

  describe("待機枠が1つの場合", () => {
    const narrowPuzzle = { ...puzzle, bayCount: 1 };

    test("どの順でも手詰まりになるので解けないこと", () => {
      const clearable = createShuttleParkingClearability(narrowPuzzle).canClear(
        createShuttleParkingInitialState(narrowPuzzle),
      );

      expect(clearable).toBe(false);
    });
  });

  test("たどる状態が上限を超えたら RangeError を投げること", () => {
    const limited = createShuttleParkingClearability(lotPuzzles[0]!, 1);

    function judge() {
      return limited.canClear(createShuttleParkingInitialState(lotPuzzles[0]!));
    }

    expect(judge).toThrow(RangeError);
  });
});

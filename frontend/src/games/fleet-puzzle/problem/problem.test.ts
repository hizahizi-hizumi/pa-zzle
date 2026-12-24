import {
  assertFleetPuzzleProblem,
  FLEET_PUZZLE_GENERATOR_VERSION,
  isCurrentFleetPuzzleProblemIdentity,
  isFleetPuzzleRecordedProblemIdentity,
} from "@/games/fleet-puzzle/problem/problem";
import { parseFleetPuzzleBoard } from "@/games/fleet-puzzle/puzzle/board";

describe("assertFleetPuzzleProblem", () => {
  test("隠れた船がある問題を受け入れること", () => {
    const act = () =>
      assertFleetPuzzleProblem({
        board: parseFleetPuzzleBoard("3x3|21|201|210|L........"),
      });

    expect(act).not.toThrow();
  });

  test("始めから解けている問題を拒否すること", () => {
    const act = () =>
      assertFleetPuzzleProblem({
        board: parseFleetPuzzleBoard("3x3|21|201|210|LR....O.."),
      });

    expect(act).toThrow(RangeError);
  });
});

const identity = {
  generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
  seed: "1000000",
  conditions: {
    size: 6,
    fleet: "322111",
    revealPolicy: "any",
    hardestTier: "placement",
  },
} as const;

describe("isCurrentFleetPuzzleProblemIdentity", () => {
  const cases = [
    ["今の版の identity", identity, true],
    ["前の版", { ...identity, generatorVersion: "0" }, false],
    ["空の seed", { ...identity, seed: "" }, false],
    [
      "提供していない大きさ",
      { ...identity, conditions: { ...identity.conditions, size: 5 } },
      false,
    ],
    [
      "知らない見せ方",
      {
        ...identity,
        conditions: { ...identity.conditions, revealPolicy: "unknown" },
      },
      false,
    ],
    [
      "船の無い一覧",
      { ...identity, conditions: { ...identity.conditions, fleet: "" } },
      false,
    ],
    ["オブジェクトでない値", null, false],
  ] as const;

  test.each(cases)("%s かを見分けること", (_, value, expected) => {
    const result = isCurrentFleetPuzzleProblemIdentity(value);

    expect(result).toBe(expected);
  });
});

describe("isFleetPuzzleRecordedProblemIdentity", () => {
  const cases = [
    ["今の版の identity", identity, true],
    ["今の版で壊れた生成条件", { ...identity, conditions: { size: 6 } }, false],
    [
      "ほかの版の identity",
      { ...identity, generatorVersion: "0", conditions: {} },
      true,
    ],
  ] as const;

  test.each(cases)("%s を記録として読めるか返すこと", (_, value, expected) => {
    const result = isFleetPuzzleRecordedProblemIdentity(value);

    expect(result).toBe(expected);
  });
});

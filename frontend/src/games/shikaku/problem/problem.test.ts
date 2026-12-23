import {
  assertShikakuProblem,
  createShikakuSolveWorkload,
  isCurrentShikakuProblemIdentity,
  isShikakuRecordedProblemIdentity,
  isShikakuSolveWorkload,
  SHIKAKU_GENERATOR_VERSION,
} from "@/games/shikaku/problem/problem";
import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";

describe("assertShikakuProblem", () => {
  const largestBoard = parseShikakuBoard(Array(12).fill("a........."));

  test("横10×縦12で、数字の合計がマスの数と同じ盤面を受け付けること", () => {
    const act = () => assertShikakuProblem({ board: largestBoard });

    expect(act).not.toThrow();
  });

  const invalidCases = [
    ["13行ある", parseShikakuBoard(Array(13).fill("a........."))],
    ["11列ある", parseShikakuBoard(Array(12).fill("b.........."))],
    ["数字の合計がマスの数より少ない", parseShikakuBoard(["2.", ".."])],
    ["1の数字がある", parseShikakuBoard(["3.", ".1"])],
  ] as const;

  test.each(invalidCases)("%s 盤面を拒否すること", (_, board) => {
    const act = () => assertShikakuProblem({ board });

    expect(act).toThrow(RangeError);
  });
});

describe("createShikakuSolveWorkload", () => {
  const problem = { board: parseShikakuBoard(["2.4", ".4.", "..."]) };

  test("マスの数と数字の個数を数えること", () => {
    const workload = createShikakuSolveWorkload(problem);

    expect(workload).toEqual({ cellCount: 9, clueCount: 3 });
  });
});

describe("isCurrentShikakuProblemIdentity", () => {
  const identity = {
    generatorVersion: SHIKAKU_GENERATOR_VERSION,
    seed: "5000001",
    conditions: { rows: 12, columns: 10, areaProfile: "extra-large" },
  };

  const cases = [
    ["今の版の identity", identity, true],
    ["版の違う identity", { ...identity, generatorVersion: "0" }, false],
    ["seed の無い identity", { ...identity, seed: "" }, false],
    [
      "行の多すぎる identity",
      { ...identity, conditions: { ...identity.conditions, rows: 13 } },
      false,
    ],
    [
      "列の多すぎる identity",
      { ...identity, conditions: { ...identity.conditions, columns: 11 } },
      false,
    ],
    [
      "数の選び方の無い identity",
      { ...identity, conditions: { rows: 12, columns: 10 } },
      false,
    ],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isCurrentShikakuProblemIdentity(value);

    expect(result).toBe(expected);
  });
});

describe("isShikakuRecordedProblemIdentity", () => {
  const olderIdentity = {
    generatorVersion: "0",
    seed: "older",
    conditions: { size: 7 },
  };

  test("版の違う identity も、版と seed があれば記録の identity として読むこと", () => {
    const result = isShikakuRecordedProblemIdentity(olderIdentity);

    expect(result).toBe(true);
  });
});

describe("isShikakuSolveWorkload", () => {
  const cases = [
    ["マスと数字のある作業量", { cellCount: 120, clueCount: 16 }, true],
    ["盤面に入りきらない作業量", { cellCount: 121, clueCount: 16 }, false],
    ["数字の無い作業量", { cellCount: 49, clueCount: 0 }, false],
    ["数字の多すぎる作業量", { cellCount: 49, clueCount: 25 }, false],
    ["数でない作業量", { cellCount: "49", clueCount: 10 }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isShikakuSolveWorkload(value);

    expect(result).toBe(expected);
  });
});

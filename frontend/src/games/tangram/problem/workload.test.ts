import {
  isTangramWorkload,
  measureTangramWorkload,
} from "@/games/tangram/problem/workload";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";

describe("measureTangramWorkload", () => {
  test("7枚の23個の角から、影の輪郭に見える角を引いて数えること", () => {
    const workload = measureTangramWorkload(solvedBoards.square.board);

    expect(workload).toEqual({ hiddenCornerCount: 19 });
  });
});

describe("isTangramWorkload", () => {
  const cases = [
    ["見えない角の数がある値", { hiddenCornerCount: 0 }, true],
    ["負の数の値", { hiddenCornerCount: -1 }, false],
    ["数の無い値", {}, false],
  ] as const;

  test.each(cases)("%sを判定すること", (_, value, expected) => {
    const accepted = isTangramWorkload(value);

    expect(accepted).toBe(expected);
  });
});

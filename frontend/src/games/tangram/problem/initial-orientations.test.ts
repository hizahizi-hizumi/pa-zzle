import { listExactTangramSolutions } from "@/games/tangram/problem/generation/exact-solver";
import {
  canFillWithoutTurning,
  drawTangramInitialOrientations,
} from "@/games/tangram/problem/initial-orientations";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import { parseTangramOrientations } from "@/games/tangram/puzzle/notation";

describe("drawTangramInitialOrientations", () => {
  const { board } = solvedBoards.cat;
  const solutions = listExactTangramSolutions(board);

  test("どの埋め方でも、始めの向きのままでは埋まらない向きを返すこと", () => {
    const orientations = parseTangramOrientations(
      drawTangramInitialOrientations(board.outline),
    );

    expect(canFillWithoutTurning(orientations, solutions)).toBe(false);
  });

  test("同じ影には、いつも同じ向きを返すこと", () => {
    const orientations = [0, 1].map(() =>
      drawTangramInitialOrientations(board.outline),
    );

    expect(orientations[0]).toBe(orientations[1]);
  });
});

describe("canFillWithoutTurning", () => {
  const { solution } = solvedBoards.square;
  const cases = [
    ["埋めた向きのまま", solution, true],
    [
      "同じ形の2枚の向きを入れ替えた",
      solution.with(0, solution[1]!).with(1, solution[0]!),
      true,
    ],
    ["1枚だけ回した", solution.with(0, { ...solution[0]!, turn: 5 }), false],
  ] as const;

  test.each(cases)("%s並びを判定すること", (_, orientations, expected) => {
    const fillable = canFillWithoutTurning(orientations, [solution]);

    expect(fillable).toBe(expected);
  });
});

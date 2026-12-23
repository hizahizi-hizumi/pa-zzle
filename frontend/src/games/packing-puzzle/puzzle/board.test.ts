import {
  createInitialPackingPuzzleState,
  isInitialPackingPuzzleState,
  isPackingPuzzleOpenCell,
  listPackingPuzzleOpenCells,
} from "@/games/packing-puzzle/puzzle/board";
import { parseFilledBoard } from "@/games/packing-puzzle/puzzle/board.test-support";

const { board } = parseFilledBoard(["AAB#", "AABB", "CC#B", "CC##"]);

describe("isPackingPuzzleOpenCell", () => {
  const cases = [
    ["開いたマス", { row: 2, column: 1 }, true],
    ["欠け", { row: 0, column: 3 }, false],
    ["穴", { row: 2, column: 2 }, false],
    ["枠の上", { row: -1, column: 0 }, false],
    ["枠の下", { row: 4, column: 0 }, false],
    ["開いたマスの行の左", { row: 2, column: -1 }, false],
    ["開いたマスの行の右", { row: 1, column: 4 }, false],
  ] as const;

  test.each(cases)("%sが置けるマスかを判定すること", (_, cell, expected) => {
    const open = isPackingPuzzleOpenCell(board.frame, cell);

    expect(open).toBe(expected);
  });
});

describe("listPackingPuzzleOpenCells", () => {
  const { frame } = parseFilledBoard(["#AA", "AA#"]).board;

  test("欠けを除いたマスを、上の行から左の順に挙げること", () => {
    const cells = listPackingPuzzleOpenCells(frame);

    expect(cells).toEqual([
      { row: 0, column: 1 },
      { row: 0, column: 2 },
      { row: 1, column: 0 },
      { row: 1, column: 1 },
    ]);
  });
});

describe("isInitialPackingPuzzleState", () => {
  const initial = createInitialPackingPuzzleState(board);
  const cases = [
    ["始めの状態", initial, true],
    [
      "回しただけの状態",
      initial.with(0, { rotation: 1, position: null }),
      false,
    ],
    [
      "向きを変えずに置いた状態",
      initial.with(0, { rotation: 0, position: { row: 0, column: 0 } }),
      false,
    ],
  ] as const;

  test.each(cases)("%sを判定すること", (_, state, expected) => {
    const result = isInitialPackingPuzzleState(state);

    expect(result).toBe(expected);
  });
});

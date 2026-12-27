import {
  describePackingPuzzleOperation,
  type PackingPuzzleAction,
} from "@/games/packing-puzzle/play/operation";
import {
  createInitialPackingPuzzleState,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import { parseFilledBoard } from "@/games/packing-puzzle/puzzle/board.test-support";

const { board } = parseFilledBoard(["AAAB#", "AABBB", "DD##C", "DDCCC"]);
const largeIndex = 0;
const squareIndex = 3;
const squarePosition = { row: 2, column: 0 };
const state = createInitialPackingPuzzleState(board).with(squareIndex, {
  rotation: 0,
  position: squarePosition,
});
const untouched = createInitialPackingPuzzleState(board);

describe("describePackingPuzzleOperation", () => {
  const cases: readonly [
    string,
    PackingPuzzleState,
    PackingPuzzleAction,
    unknown,
  ][] = [
    [
      "手元のピースを押すと、形の変わる回転",
      state,
      { type: "tap", pieceIndex: largeIndex },
      { type: "turned", pieceIndex: largeIndex, reshaped: true },
    ],
    [
      "手元の正方形を押すと、形の変わらない回転",
      untouched,
      { type: "tap", pieceIndex: squareIndex },
      { type: "turned", pieceIndex: squareIndex, reshaped: false },
    ],
    [
      "枠のピースを押すと、手元へ戻したこと",
      state,
      { type: "tap", pieceIndex: squareIndex },
      { type: "returned", pieceIndex: squareIndex },
    ],
    [
      "置ける所で離すと、置いたこと",
      state,
      {
        type: "drop",
        pieceIndex: largeIndex,
        position: { row: 0, column: 0 },
      },
      { type: "placed", pieceIndex: largeIndex },
    ],
    [
      "置けない所で離すと、離した所",
      state,
      {
        type: "drop",
        pieceIndex: largeIndex,
        position: { row: 1, column: 0 },
      },
      {
        type: "rejected",
        pieceIndex: largeIndex,
        position: { row: 1, column: 0 },
      },
    ],
    [
      "枠のピースを手元で離すと、手元へ戻したこと",
      state,
      { type: "drop", pieceIndex: squareIndex, position: null },
      { type: "returned", pieceIndex: squareIndex },
    ],
    [
      "枠のピースを枠に掛からない所で離すと、手元へ戻したこと",
      state,
      {
        type: "drop",
        pieceIndex: squareIndex,
        position: { row: 9, column: 0 },
      },
      { type: "returned", pieceIndex: squareIndex },
    ],
  ];

  test.each(cases)("%sを知らせること", (_, puzzleState, action, expected) => {
    const operation = describePackingPuzzleOperation(
      board,
      puzzleState,
      action,
    );

    expect(operation).toEqual(expected);
  });

  const silentCases: readonly [string, PackingPuzzleAction][] = [
    [
      "同じ所へ置き直した操作",
      { type: "drop", pieceIndex: squareIndex, position: squarePosition },
    ],
    [
      "手元のピースを手元で離した操作",
      { type: "drop", pieceIndex: largeIndex, position: null },
    ],
    [
      "手元のピースを枠に掛からない所で離した操作",
      {
        type: "drop",
        pieceIndex: largeIndex,
        position: { row: 9, column: 0 },
      },
    ],
  ];

  test.each(silentCases)("%sは知らせないこと", (_, action) => {
    const operation = describePackingPuzzleOperation(board, state, action);

    expect(operation).toBeNull();
  });
});

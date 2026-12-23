import { createInitialPackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import { parseFilledBoard } from "@/games/packing-puzzle/puzzle/board.test-support";
import {
  dropPackingPuzzlePiece,
  tapPackingPuzzlePiece,
} from "@/games/packing-puzzle/puzzle/transitions";

const { board } = parseFilledBoard(["AABB#", "AAABB", "C##DD", "CCCDD"]);
const [pentominoIndex, zigzagIndex, squareIndex] = [0, 1, 3] as const;
const initial = createInitialPackingPuzzleState(board);

describe("tapPackingPuzzlePiece", () => {
  test("手元のピースを1つ先の向きにすること", () => {
    const state = tapPackingPuzzlePiece(board, initial, pentominoIndex);

    expect(state[pentominoIndex]).toEqual({ rotation: 1, position: null });
  });

  test("向きの種類が2つのピースは、2回で始めの向きに戻すこと", () => {
    const state = tapPackingPuzzlePiece(
      board,
      tapPackingPuzzlePiece(board, initial, zigzagIndex),
      zigzagIndex,
    );

    expect(state).toEqual(initial);
  });

  test("回しても形の変わらないピースでは、状態を変えないこと", () => {
    const state = tapPackingPuzzlePiece(board, initial, squareIndex);

    expect(state).toBe(initial);
  });

  describe("回してから置いたピースの場合", () => {
    const placed = initial.with(zigzagIndex, {
      rotation: 1,
      position: { row: 0, column: 0 },
    });

    test("向きを保って手元へ戻すこと", () => {
      const state = tapPackingPuzzlePiece(board, placed, zigzagIndex);

      expect(state[zigzagIndex]).toEqual({ rotation: 1, position: null });
    });
  });
});

describe("dropPackingPuzzlePiece", () => {
  const placed = initial.with(squareIndex, {
    rotation: 0,
    position: { row: 0, column: 0 },
  });

  test("置ける所で離すと、そこへ置くこと", () => {
    const state = dropPackingPuzzlePiece(board, initial, squareIndex, {
      row: 0,
      column: 0,
    });

    expect(state).toEqual(placed);
  });

  test("置いたピースを別の置ける所で離すと、そこへ動かすこと", () => {
    const state = dropPackingPuzzlePiece(board, placed, squareIndex, {
      row: 0,
      column: 1,
    });

    expect(state[squareIndex]?.position).toEqual({ row: 0, column: 1 });
  });

  test("置いたピースを置けない所で離すと、手元へ戻すこと", () => {
    const state = dropPackingPuzzlePiece(board, placed, squareIndex, {
      row: 2,
      column: 1,
    });

    expect(state).toEqual(initial);
  });

  test("置いたピースを手元で離すと、手元へ戻すこと", () => {
    const state = dropPackingPuzzlePiece(board, placed, squareIndex, null);

    expect(state).toEqual(initial);
  });

  const unchangedCases = [
    ["置いたピースを同じ所で離す", placed, { row: 0, column: 0 }],
    ["手元のピースを置けない所で離す", initial, { row: 2, column: 1 }],
    ["手元のピースを手元で離す", initial, null],
  ] as const;

  test.each(unchangedCases)(
    "%sと、状態を変えないこと",
    (_, before, position) => {
      const state = dropPackingPuzzlePiece(
        board,
        before,
        squareIndex,
        position,
      );

      expect(state).toBe(before);
    },
  );
});

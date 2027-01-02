import { createInitialTangramState } from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import type { DecimalPoint } from "@/games/tangram/puzzle/geometry";
import { performTangramAction } from "@/games/tangram/puzzle/transitions";

const { board, solution } = solvedBoards.square;
const initial = createInitialTangramState(board);
const [largeIndex, parallelogramIndex] = [0, 3] as const;
const placed = initial
  .with(largeIndex, solution[largeIndex]!)
  .with(parallelogramIndex, solution[parallelogramIndex]!);
/** 大きい三角形を答えの所に置いたときの中心。 */
const largeCenter: DecimalPoint = { x: 2, y: 10 / 3 };
const farCenter: DecimalPoint = { x: 20, y: 20 };

describe("performTangramAction", () => {
  describe("ピースを押した場合", () => {
    test("手元のピースを1つ先の向きにすること", () => {
      const state = performTangramAction(board, initial, {
        type: "tap",
        pieceIndex: largeIndex,
      });

      expect(state).toEqual(
        initial.with(largeIndex, { turn: 2, flipped: false, position: null }),
      );
    });

    test("置いたピースを、向きを保って手元へ戻すこと", () => {
      const state = performTangramAction(board, placed, {
        type: "tap",
        pieceIndex: largeIndex,
      });

      expect(state[largeIndex]).toEqual({
        ...solution[largeIndex]!,
        position: null,
      });
    });
  });

  describe("裏返すボタンを押した場合", () => {
    test("手元の平行四辺形を、左右に裏返すこと", () => {
      const state = performTangramAction(board, initial, {
        type: "flip",
        pieceIndex: parallelogramIndex,
      });

      expect(state[parallelogramIndex]).toEqual({
        turn: 3,
        flipped: false,
        position: null,
      });
    });

    test("置いた平行四辺形を、手元へ戻して裏返すこと", () => {
      const state = performTangramAction(board, placed, {
        type: "flip",
        pieceIndex: parallelogramIndex,
      });

      expect(state[parallelogramIndex]).toEqual({
        turn: 3,
        flipped: false,
        position: null,
      });
    });

    test("裏返しても回せば同じ形になるピースでは、状態を変えないこと", () => {
      const state = performTangramAction(board, placed, {
        type: "flip",
        pieceIndex: largeIndex,
      });

      expect(state).toBe(placed);
    });
  });

  describe("運んで離した場合", () => {
    test("落ち着く所の近くで離すと、そこへ置くこと", () => {
      const state = performTangramAction(board, initial, {
        type: "drop",
        pieceIndex: largeIndex,
        center: {
          x: largeCenter.x + 0.3,
          y: largeCenter.y - 0.3,
        },
      });

      expect(state[largeIndex]).toEqual(solution[largeIndex]);
    });

    test("置いたピースを落ち着く所の無い所で離すと、手元へ戻すこと", () => {
      const state = performTangramAction(board, placed, {
        type: "drop",
        pieceIndex: largeIndex,
        center: farCenter,
      });

      expect(state[largeIndex]?.position).toBeNull();
    });

    const unchangedCases = [
      ["置いたピースを、今の所の近くで離す", placed, largeCenter],
      ["手元のピースを、落ち着く所の無い所で離す", initial, farCenter],
    ] as const;

    test.each(unchangedCases)(
      "%sと、状態を変えないこと",
      (_, before, center) => {
        const state = performTangramAction(board, before, {
          type: "drop",
          pieceIndex: largeIndex,
          center,
        });

        expect(state).toBe(before);
      },
    );
  });
});

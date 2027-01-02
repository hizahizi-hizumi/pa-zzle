import { createInitialTangramState } from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import type { DecimalPoint } from "@/games/tangram/puzzle/geometry";
import {
  dropTangramPiece,
  flipTangramPiece,
  tapTangramPiece,
} from "@/games/tangram/puzzle/transitions";

const { board, solution } = solvedBoards.square;
const initial = createInitialTangramState(board);
const [largeIndex, parallelogramIndex] = [0, 3] as const;
const placed = initial
  .with(largeIndex, solution[largeIndex]!)
  .with(parallelogramIndex, solution[parallelogramIndex]!);
/** 大きい三角形を答えの所に置いたときの中心。 */
const largeCenter: DecimalPoint = { x: 2, y: 10 / 3 };
const farCenter: DecimalPoint = { x: 20, y: 20 };

describe("tapTangramPiece", () => {
  test("手元のピースを1つ先の向きにすること", () => {
    const state = tapTangramPiece(initial, largeIndex);

    expect(state).toEqual(
      initial.with(largeIndex, { turn: 2, flipped: false, position: null }),
    );
  });

  test("置いたピースを、向きを保って手元へ戻すこと", () => {
    const state = tapTangramPiece(placed, largeIndex);

    expect(state[largeIndex]).toEqual({
      ...solution[largeIndex]!,
      position: null,
    });
  });
});

describe("flipTangramPiece", () => {
  test("手元の平行四辺形を、左右に裏返すこと", () => {
    const state = flipTangramPiece(initial, parallelogramIndex);

    expect(state[parallelogramIndex]).toEqual({
      turn: 3,
      flipped: false,
      position: null,
    });
  });

  test("置いた平行四辺形を、手元へ戻して裏返すこと", () => {
    const state = flipTangramPiece(placed, parallelogramIndex);

    expect(state[parallelogramIndex]).toEqual({
      turn: 3,
      flipped: false,
      position: null,
    });
  });

  test("裏返しても回せば同じ形になるピースでは、状態を変えないこと", () => {
    const state = flipTangramPiece(placed, largeIndex);

    expect(state).toBe(placed);
  });
});

describe("dropTangramPiece", () => {
  test("落ち着く所の近くで離すと、そこへ置くこと", () => {
    const state = dropTangramPiece(board, initial, largeIndex, {
      x: largeCenter.x + 0.3,
      y: largeCenter.y - 0.3,
    });

    expect(state[largeIndex]).toEqual(solution[largeIndex]);
  });

  const returningCases = [
    ["落ち着く所の無い所", farCenter],
    ["手元", null],
  ] as const;

  test.each(returningCases)(
    "置いたピースを%sで離すと、手元へ戻すこと",
    (_, center) => {
      const state = dropTangramPiece(board, placed, largeIndex, center);

      expect(state[largeIndex]?.position).toBeNull();
    },
  );

  const unchangedCases = [
    ["置いたピースを、今の所の近くで離す", placed, largeCenter],
    ["手元のピースを、落ち着く所の無い所で離す", initial, farCenter],
    ["手元のピースを手元で離す", initial, null],
  ] as const;

  test.each(unchangedCases)("%sと、状態を変えないこと", (_, before, center) => {
    const state = dropTangramPiece(board, before, largeIndex, center);

    expect(state).toBe(before);
  });
});

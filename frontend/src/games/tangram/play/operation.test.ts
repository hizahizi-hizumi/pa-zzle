import { describeTangramOperation } from "@/games/tangram/play/operation";
import { createInitialTangramState } from "@/games/tangram/puzzle/board";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import type { TangramAction } from "@/games/tangram/puzzle/transitions";

const { board, solution } = solvedBoards.square;
const [largeIndex, parallelogramIndex, squareIndex] = [0, 3, 4] as const;
const largeCenter = { x: 2, y: 10 / 3 };
const farCenter = { x: 20, y: 20 };
const state = createInitialTangramState(board).with(
  largeIndex,
  solution[largeIndex]!,
);

describe("describeTangramOperation", () => {
  const cases: readonly [string, TangramAction, unknown][] = [
    [
      "手元のピースを押すと、回したこと",
      { type: "tap", pieceIndex: squareIndex },
      { type: "turned", pieceIndex: squareIndex },
    ],
    [
      "影の上のピースを押すと、手元へ戻したこと",
      { type: "tap", pieceIndex: largeIndex },
      { type: "returned", pieceIndex: largeIndex },
    ],
    [
      "平行四辺形を裏返すと、裏返したこと",
      { type: "flip", pieceIndex: parallelogramIndex },
      { type: "flipped", pieceIndex: parallelogramIndex },
    ],
    [
      "落ち着く所の近くで離すと、置いたこと",
      { type: "drop", pieceIndex: squareIndex, center: { x: 3.1, y: 2 } },
      { type: "placed", pieceIndex: squareIndex },
    ],
    [
      "影の上の落ち着く所が無い所で離すと、妨げた物と離した所",
      { type: "drop", pieceIndex: squareIndex, center: { x: 2, y: 3.2 } },
      {
        type: "rejected",
        pieceIndex: squareIndex,
        obstacle: "piece",
        center: { x: 2, y: 3.2 },
      },
    ],
    [
      "影の上のピースを影から離れた所で離すと、手元へ戻したこと",
      { type: "drop", pieceIndex: largeIndex, center: farCenter },
      { type: "returned", pieceIndex: largeIndex },
    ],
  ];

  test.each(cases)("%sを知らせること", (_, action, expected) => {
    const operation = describeTangramOperation(board, state, action);

    expect(operation).toEqual(expected);
  });

  const silentCases: readonly [string, TangramAction][] = [
    [
      "同じ所へ置き直した操作",
      { type: "drop", pieceIndex: largeIndex, center: largeCenter },
    ],
    [
      "手元のピースを影から離れた所で離した操作",
      { type: "drop", pieceIndex: squareIndex, center: farCenter },
    ],
  ];

  test.each(silentCases)("%sは知らせないこと", (_, action) => {
    const operation = describeTangramOperation(board, state, action);

    expect(operation).toBeNull();
  });
});

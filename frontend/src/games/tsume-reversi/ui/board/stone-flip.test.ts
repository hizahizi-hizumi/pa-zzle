import { TSUME_REVERSI_WHITE_MOVE_DELAY_MS } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import { parseTsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board-notation";
import {
  findTsumeReversiMove,
  type TsumeReversiMove,
} from "@/games/tsume-reversi/puzzle/rules";
import {
  getTsumeReversiFlipsDurationMs,
  getTsumeReversiStoneDirection,
  listTsumeReversiStoneFlips,
} from "@/games/tsume-reversi/ui/board/stone-flip";

function findBlackMove(notation: string, cellIndex: number): TsumeReversiMove {
  return findTsumeReversiMove(
    parseTsumeReversiBoard(notation),
    "black",
    cellIndex,
  )!;
}

/** 左上の角から、右へ2つ、右下へ1つ、下へ4つの白をはさむ。 */
const threeWayMove = findBlackMove(
  ".WWB../WW..../W.B.../W...../W...../B.....",
  0,
);

describe("getTsumeReversiStoneDirection", () => {
  const cases = [
    ["右", 9, { stepCount: 2, angleDeg: 0 }],
    ["下", 19, { stepCount: 2, angleDeg: 90 }],
    ["右上", 2, { stepCount: 1, angleDeg: -45 }],
  ] as const;

  test.each(cases)(
    "%sにある石の、遠さと向きを返すこと",
    (_, toCellIndex, expected) => {
      const direction = getTsumeReversiStoneDirection(7, toCellIndex);

      expect(direction).toEqual(expected);
    },
  );
});

describe("listTsumeReversiStoneFlips", () => {
  test("置いた石に近い石から順に、同じ遠さの石は向きが違っても同時に裏返り始めること", () => {
    const flips = listTsumeReversiStoneFlips(threeWayMove);

    const cellsInOrder = Object.values(
      Object.groupBy(flips, ({ delayMs }) => String(delayMs)),
    ).map((group) => group?.map(({ cellIndex }) => cellIndex));

    expect(cellsInOrder).toEqual([[1, 6, 7], [2, 12], [18], [24]]);
  });
});

describe("getTsumeReversiFlipsDurationMs", () => {
  test("いちばん遠くまで裏返る手でも、白が打つ前に裏返り終わること", () => {
    const durationMs = getTsumeReversiFlipsDurationMs(threeWayMove);

    expect(durationMs).toBeLessThan(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);
  });
});

import {
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import { getMatchstickTargetLabel } from "@/games/matchstick/ui/board/place-label";

describe("getMatchstickTargetLabel", () => {
  const board = createMatchstickBoard("9-2=8");
  const cases = [
    [
      { cellIndex: 0, slot: matchstickDigitSlots.indexOf("upper-left") },
      "stick",
      "1文字目 左上の棒",
    ],
    [
      { cellIndex: 1, slot: matchstickOperatorSlots.indexOf("vertical") },
      "open-place",
      "2文字目 縦のへこんだ場所",
    ],
    [
      { cellIndex: 3, slot: matchstickOperatorSlots.indexOf("parallel") },
      "lifted-stick",
      "4文字目 下の横の持っている棒",
    ],
    [
      { cellIndex: 3, slot: matchstickOperatorSlots.indexOf("center") },
      "stick",
      "4文字目 上の横の棒",
    ],
  ] as const;

  test.each(cases)(
    "%o の %s を、字の順番と位置で呼ぶこと",
    (place, kind, expected) => {
      const label = getMatchstickTargetLabel(board, place, kind);

      expect(label).toBe(expected);
    },
  );
});

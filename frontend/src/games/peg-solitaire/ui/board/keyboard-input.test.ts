import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";
import { findHoleByArrowKey } from "@/games/peg-solitaire/ui/board/keyboard-input";

/** 穴の番号は、上が 0、真ん中の行が 1〜3、下が 4。 */
const { board } = parsePegSolitaireGrid([" . ", "...", " . "]);

describe("findHoleByArrowKey", () => {
  const cases = [
    ["右の穴へ移る", "ArrowRight", 1, 2],
    ["上の穴へ移る", "ArrowUp", 2, 0],
    ["盤の端では動かない", "ArrowLeft", 1, 1],
    ["十字の欠けた所へは動かない", "ArrowUp", 3, 3],
    ["矢印でないキーは受けない", "a", 2, null],
  ] as const;

  test.each(cases)("%sこと", (_, key, from, expected) => {
    const holeIndex = findHoleByArrowKey(board, from, key);

    expect(holeIndex).toBe(expected);
  });
});

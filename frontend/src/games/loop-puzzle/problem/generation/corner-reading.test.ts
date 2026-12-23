import { readLoopPuzzleCorners } from "@/games/loop-puzzle/problem/generation/corner-reading";
import { parseLoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";
import { measureLoopPuzzleReadingSoundness } from "@/games/loop-puzzle/problem/generation/reading-soundness.test-support";

describe("readLoopPuzzleCorners", () => {
  /** 横の辺は 0〜15、縦の辺は 16〜30。上の端の左から2つ目が 3、3つ目が 1。 */
  const board = parseLoopPuzzleReadingBoard([".31.", "....", "...."]);

  test("盤の端で隣り合う 3 と 1 から、3 の端の辺を線、1 の端に着かない辺を × にすること", () => {
    const findings = readLoopPuzzleCorners(
      board,
      new Uint8Array(board.grid.edgeCount),
      "neighbor",
    );

    expect(findings).toEqual({ lines: [1], crosses: [19, 6] });
  });

  test.each([
    ["隣り合う数字と斜めの数字", "neighbor"],
    ["斜めに続く数字の連なり", "chain"],
  ] as const)(
    "%s の定石で決めた辺が、途中の盤面に合う答えの全部と食い違わないこと",
    (_, reach) => {
      const { wrongCount, helpfulCount } = measureLoopPuzzleReadingSoundness(
        (current, marks) => readLoopPuzzleCorners(current, marks, reach),
      );

      expect(wrongCount).toBe(0);
      expect(helpfulCount).toBeGreaterThan(10);
    },
  );
});

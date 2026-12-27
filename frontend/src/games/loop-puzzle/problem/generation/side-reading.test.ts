import { measureLoopPuzzleReadingSoundness } from "@/games/loop-puzzle/problem/generation/reading-soundness.test-support";
import {
  readLoopPuzzleConnectedSides,
  readLoopPuzzleSides,
} from "@/games/loop-puzzle/problem/generation/side-reading";

describe("readLoopPuzzleSides", () => {
  test("内と外で決めた辺が、途中の盤面に合う答えの全部と食い違わないこと", () => {
    const { wrongCount, helpfulCount } = measureLoopPuzzleReadingSoundness(
      (board, marks) => readLoopPuzzleSides(board, marks, true),
    );

    expect(wrongCount).toBe(0);
    expect(helpfulCount).toBeGreaterThan(10);
  });
});

describe("readLoopPuzzleConnectedSides", () => {
  test("内どうしと外どうしのつながりで決めた辺が、途中の盤面に合う答えの全部と食い違わないこと", () => {
    const { wrongCount, helpfulCount } = measureLoopPuzzleReadingSoundness(
      readLoopPuzzleConnectedSides,
    );

    expect(wrongCount).toBe(0);
    expect(helpfulCount).toBeGreaterThan(10);
  });
});

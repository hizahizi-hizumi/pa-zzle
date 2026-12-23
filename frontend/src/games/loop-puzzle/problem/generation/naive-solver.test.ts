import { smallLoopReadings } from "@/games/loop-puzzle/problem/generation/human-solver";
import {
  playLoopPuzzleByDrawing,
  playLoopPuzzleByGuessing,
} from "@/games/loop-puzzle/problem/generation/naive-solver";
import { parseLoopPuzzleReadingBoard } from "@/games/loop-puzzle/problem/generation/reading-board";
import { createProblemSeededRandom } from "@/games/problem-seed";

/** 上の2マスを囲む輪が答えの盤面。 */
const board = parseLoopPuzzleReadingBoard(["3.", ".1"]);

describe("playLoopPuzzleByDrawing", () => {
  test.each(["random", "greedy"] as const)(
    "%s で、行き詰まったら待ったで戻しながら解くこと",
    (policy) => {
      const result = playLoopPuzzleByDrawing(
        board,
        policy,
        createProblemSeededRandom(`naive-${policy}`),
        500,
      );

      expect(result.solved).toBe(true);
      expect(result.moveCount).toBeGreaterThanOrEqual(6);
    },
  );

  test("引く回数の上限に達したら、解けていないと返すこと", () => {
    const result = playLoopPuzzleByDrawing(
      board,
      "random",
      createProblemSeededRandom("naive-budget"),
      0,
    );

    expect(result).toEqual({ solved: false, moveCount: 0, undoCount: 0 });
  });
});

describe("playLoopPuzzleByGuessing", () => {
  test("読みで決まる盤面を、仮置きせずに解くこと", () => {
    const result = playLoopPuzzleByGuessing(
      parseLoopPuzzleReadingBoard([
        ".332.",
        "....3",
        ".3.13",
        ".32..",
        ".20.0",
        "1.0..",
      ]),
      smallLoopReadings,
      createProblemSeededRandom("guess-basic"),
      10,
    );

    expect(result).toEqual({ solved: true, moveCount: 0, undoCount: 0 });
  });

  test("読みで止まる盤面を、仮置きと戻しで解くこと", () => {
    const result = playLoopPuzzleByGuessing(
      board,
      smallLoopReadings,
      createProblemSeededRandom("guess-trial"),
      60,
    );

    expect(result.solved).toBe(true);
    expect(result.moveCount).toBeGreaterThan(0);
  });
});

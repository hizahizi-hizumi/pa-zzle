import { createLoopPuzzlePlayAttemptProgress } from "@/games/loop-puzzle/play-attempt";
import { parseLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import { createLoopPuzzleSession } from "@/games/loop-puzzle/session/session";

describe("createLoopPuzzlePlayAttemptProgress", () => {
  const session = {
    ...createLoopPuzzleSession(
      { board: parseLoopPuzzleBoard(["3.", ".."]) },
      1_000,
    ),
    restartCount: 1,
    undoCount: 2,
    inputCount: 14,
  };

  test("離れた時点までの実測値を進み具合にすること", () => {
    const progress = createLoopPuzzlePlayAttemptProgress(session, 41_000);

    expect(progress).toEqual({
      elapsedMs: 40_000,
      restartCount: 1,
      undoCount: 2,
      inputCount: 14,
    });
  });
});

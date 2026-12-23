import { createPearlLoopPlayAttemptProgress } from "@/games/pearl-loop/play-attempt";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { createPearlLoopSession } from "@/games/pearl-loop/session/session";

describe("createPearlLoopPlayAttemptProgress", () => {
  const session = {
    ...createPearlLoopSession(
      { board: parsePearlLoopBoard(["B..", "...", "..."]) },
      1_000,
    ),
    restartCount: 1,
    undoCount: 2,
  };

  test("離れた時点までの実測値を進み具合にすること", () => {
    const progress = createPearlLoopPlayAttemptProgress(session, 41_000);

    expect(progress).toEqual({
      elapsedMs: 40_000,
      restartCount: 1,
      undoCount: 2,
    });
  });
});

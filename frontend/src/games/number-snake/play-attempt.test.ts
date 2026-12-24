import { createNumberSnakePlayAttemptProgress } from "@/games/number-snake/play-attempt";
import { parseNumberSnakeBoard } from "@/games/number-snake/puzzle/board";
import { createNumberSnakeSession } from "@/games/number-snake/session/session";

const startSession = createNumberSnakeSession(
  { board: parseNumberSnakeBoard(["1 . 4", ". . .", "9 . ."]) },
  1_000,
);
const session = {
  ...startSession,
  judgments: { ...startSession.judgments, correctionCount: 3 },
  undoCount: 2,
  restartCount: 1,
  inputCount: 14,
};

describe("createNumberSnakePlayAttemptProgress", () => {
  test("離れた時点までの実測値を進み具合にすること", () => {
    const progress = createNumberSnakePlayAttemptProgress(session, 41_000);

    expect(progress).toEqual({
      elapsedMs: 40_000,
      correctionCount: 3,
      undoCount: 2,
      restartCount: 1,
      inputCount: 14,
    });
  });
});

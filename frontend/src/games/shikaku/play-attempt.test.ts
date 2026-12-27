import { createShikakuPlayAttemptProgress } from "@/games/shikaku/play-attempt";
import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";
import { createShikakuSession } from "@/games/shikaku/session/session";

const session = {
  ...createShikakuSession({ board: parseShikakuBoard(["2.", ".2"]) }, 1_000),
  moveCount: 14,
  restartCount: 1,
  undoCount: 2,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createShikakuPlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    moveCount: 14,
    restartCount: 1,
    undoCount: 2,
  });
});

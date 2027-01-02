import { createTangramPlayAttemptProgress } from "@/games/tangram/play-attempt";
import { solvedBoards } from "@/games/tangram/puzzle/board.test-support";
import { createTangramSession } from "@/games/tangram/session/session";

const session = {
  ...createTangramSession(solvedBoards.cat.board, 1_000),
  placeCount: 7,
  returnCount: 3,
  restartCount: 1,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createTangramPlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    placeCount: 7,
    returnCount: 3,
    restartCount: 1,
  });
});

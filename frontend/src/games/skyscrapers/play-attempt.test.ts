import { createSkyscrapersPlayAttemptProgress } from "@/games/skyscrapers/play-attempt";
import { parseSkyscrapersBoard } from "@/games/skyscrapers/puzzle/board";
import { createSkyscrapersSession } from "@/games/skyscrapers/session/session";

const session = {
  ...createSkyscrapersSession(
    { board: parseSkyscrapersBoard("103002000000") },
    1_000,
  ),
  retractionCount: 3,
  restartCount: 1,
  undoCount: 2,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createSkyscrapersPlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    retractionCount: 3,
    restartCount: 1,
    undoCount: 2,
  });
});

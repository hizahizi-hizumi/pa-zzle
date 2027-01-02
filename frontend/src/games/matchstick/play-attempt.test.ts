import { createMatchstickPlayAttemptProgress } from "@/games/matchstick/play-attempt";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import { createMatchstickSession } from "@/games/matchstick/session/session";

const session = {
  ...createMatchstickSession(
    { startBoard: createMatchstickBoard("9-2=8"), moveLimit: 1 },
    1_000,
  ),
  missedPlacementCount: 3,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createMatchstickPlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({ elapsedMs: 40_000, missedPlacementCount: 3 });
});

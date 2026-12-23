import { createMake24PlayAttemptProgress } from "@/games/make-24/play-attempt";
import { createMake24Session } from "@/games/make-24/session/session";

const session = {
  ...createMake24Session({ numbers: [2, 5, 7, 10] }, 1_000),
  combinationCount: 5,
  undoCount: 2,
  restartCount: 1,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createMake24PlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    combinationCount: 5,
    undoCount: 2,
    restartCount: 1,
  });
});

import { createLightUpPlayAttemptProgress } from "@/games/light-up/play-attempt";
import type { LightUpProblem } from "@/games/light-up/problem/problem";
import { parseLightUpBoard } from "@/games/light-up/puzzle/board";
import { createLightUpSession } from "@/games/light-up/session/session";

const problem: LightUpProblem = {
  board: parseLightUpBoard([".1.", ".#.", "..2"]),
};
const session = {
  ...createLightUpSession(problem, 1_000),
  settledBulbIds: [0, 1, 2],
  removedBulbIds: [0, 1, 2],
  restartCount: 1,
  undoCount: 2,
  inputCount: 14,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createLightUpPlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    removedBulbCount: 3,
    restartCount: 1,
    undoCount: 2,
    inputCount: 14,
  });
});

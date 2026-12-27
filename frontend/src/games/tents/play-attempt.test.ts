import { createTentsPlayAttemptProgress } from "@/games/tents/play-attempt";
import type { TentsProblem } from "@/games/tents/problem/problem";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";
import { createTentsSession } from "@/games/tents/session/session";

const problem: TentsProblem = {
  board: parseTentsSolvedLayout(["TA.", "...", "AT."]).board,
};
const session = {
  ...createTentsSession(problem, 1_000),
  settledTentIds: [0, 1, 2],
  removedTentIds: [0, 1, 2],
  alreadyPitchedRemovedTentCount: 2,
  restartCount: 1,
  undoCount: 2,
  inputCount: 14,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createTentsPlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    removedTentCount: 3,
    alreadyPitchedRemovedTentCount: 2,
    restartCount: 1,
    undoCount: 2,
    inputCount: 14,
  });
});

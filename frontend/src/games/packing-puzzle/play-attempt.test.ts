import { createPackingPuzzlePlayAttemptProgress } from "@/games/packing-puzzle/play-attempt";
import { selectPackingPuzzleProblemForDifficulty } from "@/games/packing-puzzle/problem-selection";
import { createPackingPuzzleSession } from "@/games/packing-puzzle/session/session";

const { problem } = selectPackingPuzzleProblemForDifficulty("1", "attempt");
const session = {
  ...createPackingPuzzleSession(problem, 1_000),
  placeCount: 7,
  returnCount: 3,
  restartCount: 1,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createPackingPuzzlePlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    placeCount: 7,
    returnCount: 3,
    restartCount: 1,
  });
});

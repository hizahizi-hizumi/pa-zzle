import { createPipePuzzlePlayAttemptProgress } from "@/games/pipe-puzzle/play-attempt";
import { parsePipePuzzleGrid } from "@/games/pipe-puzzle/puzzle/grid-notation";
import { createPipePuzzleSession } from "@/games/pipe-puzzle/session/session";

const { board, turns } = parsePipePuzzleGrid(["┌┬╷", "╴└╴"]);
const session = {
  ...createPipePuzzleSession({ board, initialTurns: turns }, 1_000),
  turnCount: 8,
  restartCount: 1,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createPipePuzzlePlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    turnCount: 8,
    restartCount: 1,
  });
});

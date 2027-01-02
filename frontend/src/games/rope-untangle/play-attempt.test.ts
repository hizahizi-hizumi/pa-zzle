import { createRopeUntanglePlayAttemptProgress } from "@/games/rope-untangle/play-attempt";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { createRopeUntangleSession } from "@/games/rope-untangle/session/session";

const { board, ropes } = parseRopeUntangleArrangement("8:04-26:");
const session = {
  ...createRopeUntangleSession({ board, initialRopes: ropes }, 1_000),
  moveCount: 8,
  undoCount: 2,
  restartCount: 1,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createRopeUntanglePlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    moveCount: 8,
    undoCount: 2,
    restartCount: 1,
  });
});

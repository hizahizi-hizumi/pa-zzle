import { createPegSolitairePlayAttemptProgress } from "@/games/peg-solitaire/play-attempt";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";
import { createPegSolitaireSession } from "@/games/peg-solitaire/session/session";

const { board, pegs } = parsePegSolitaireGrid(["##."]);
const session = {
  ...createPegSolitaireSession({ board, initialPegs: pegs }, 1_000),
  undoCount: 3,
  restartCount: 1,
  retractedJumpCount: 7,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createPegSolitairePlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    undoCount: 3,
    restartCount: 1,
    retractedJumpCount: 7,
  });
});

import { createNumberPyramidPlayAttemptProgress } from "@/games/number-pyramid/play-attempt";
import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import { noNumberPyramidCorrections } from "@/games/number-pyramid/session/correction";
import { createNumberPyramidSession } from "@/games/number-pyramid/session/session";

const clues = parseNumberPyramidBoard([".", "12 .", ". . 5", "5 . . ."]);
const session = {
  ...createNumberPyramidSession({ clues }, 1_000),
  corrections: { ...noNumberPyramidCorrections, count: 3 },
  undoCount: 2,
  restartCount: 1,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createNumberPyramidPlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    correctionCount: 3,
    undoCount: 2,
    restartCount: 1,
  });
});

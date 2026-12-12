import { createNurikabePlayAttemptProgress } from "@/games/nurikabe/play-attempt";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";
import { createNurikabeSession } from "@/games/nurikabe/session/session";

const session = {
  ...createNurikabeSession(parseNurikabeClueRows(["2..", "...", "1.1"]), 1_000),
  settledSeaErasureCount: 3,
  restartCount: 1,
  undoCount: 2,
  strokeCount: 14,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createNurikabePlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    seaErasureCount: 3,
    restartCount: 1,
    undoCount: 2,
    strokeCount: 14,
  });
});

import { createFleetPuzzlePlayAttemptProgress } from "@/games/fleet-puzzle/play-attempt";
import { parseFleetPuzzleBoard } from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleSession } from "@/games/fleet-puzzle/session/session";

const session = {
  ...createFleetPuzzleSession(
    { board: parseFleetPuzzleBoard("3x3|21|201|210|L........") },
    1_000,
  ),
  retractedShipIds: [0, 3],
  restartCount: 1,
  undoCount: 2,
  inputCount: 14,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createFleetPuzzlePlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    retractedShipCount: 2,
    restartCount: 1,
    undoCount: 2,
    inputCount: 14,
  });
});

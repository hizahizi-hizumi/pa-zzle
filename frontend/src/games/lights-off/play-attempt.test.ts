import { createLightsOffPlayAttemptProgress } from "@/games/lights-off/play-attempt";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import { createLightsOffSession } from "@/games/lights-off/session/session";

const { board, flags } = parseLightsOffGrid(["#--", "---", "---"]);
const session = {
  ...createLightsOffSession({ board, initialLights: flags }, 1_000),
  puzzleState: parseLightsOffGrid(["-#-", "--#", "---"]).flags,
  pressCount: 8,
  removedMarkCount: 3,
  restartCount: 1,
};

test("離れた時点までの実測値を進み具合にすること", () => {
  const progress = createLightsOffPlayAttemptProgress(session, 41_000);

  expect(progress).toEqual({
    elapsedMs: 40_000,
    pressCount: 8,
    markedCellCount: 2,
    removedMarkCount: 3,
    restartCount: 1,
  });
});

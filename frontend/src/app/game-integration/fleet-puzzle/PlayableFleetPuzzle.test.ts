import { _private } from "@/app/game-integration/fleet-puzzle/PlayableFleetPuzzle";
import { createFleetPuzzleResult } from "@/games/fleet-puzzle/play/use-fleet-puzzle-play";
import { FLEET_PUZZLE_GENERATOR_VERSION } from "@/games/fleet-puzzle/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    hiddenCellCount: 96,
    stallCount: 2,
    fleetReadingCount: 1,
    lookaheadCount: 0,
    deepLookaheadCount: 0,
  };
  const completed = {
    difficulty: "5",
    problemIdentity: {
      generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
      seed: "5000028",
      conditions: {
        size: 10,
        fleet: "5433222111",
        revealPolicy: "any",
        hardestTier: "placement",
      },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createFleetPuzzleResult(
      {
        elapsedMs: 220_000,
        retractedShipCount: 1,
        restartCount: 0,
        undoCount: 1,
        inputCount: 40,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});

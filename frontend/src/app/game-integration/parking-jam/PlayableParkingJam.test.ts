import { _private } from "@/app/game-integration/parking-jam/PlayableParkingJam";
import { createParkingJamResult } from "@/games/parking-jam/play/use-parking-jam-play";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const speedReference = { vehicleCount: 14, initialBlockedVehicleCount: 6 };
  const completed = {
    difficulty: "3",
    problemIdentity: {
      generatorVersion: "2",
      seed: "record-seed",
      conditions: {
        width: 8,
        height: 8,
        vehicleCount: 14,
        roadOpeningCount: 4,
        roadOpeningSpan: 2,
        fixedAreaCount: 2,
        fixedAreaLength: 2,
        blockingPlacementProbability: 0,
      },
      generationAttempt: 2,
    },
    startedAt: 1_000,
    completedAt: 91_000,
    result: createParkingJamResult(
      {
        elapsedMs: 90_000,
        moveAttemptCount: 16,
        successfulMoveCount: 15,
        failedMoveCount: 1,
        undoCount: 1,
        restartCount: 0,
      },
      speedReference,
    ),
  } as const;

  test("結果の速さの基準から、はじめに塞がれていた車の数を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.problemFacts).toEqual({
      initialBlockedVehicleCount: 6,
    });
  });
});

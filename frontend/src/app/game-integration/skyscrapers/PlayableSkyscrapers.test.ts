import { _private } from "@/app/game-integration/skyscrapers/PlayableSkyscrapers";
import { createSkyscrapersResult } from "@/games/skyscrapers/play/use-skyscrapers-play";
import { SKYSCRAPERS_GENERATOR_VERSION } from "@/games/skyscrapers/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    buildingCount: 49,
    lightStallCount: 10,
    heavyStallCount: 7,
    crossCheckCount: 2,
  };
  const completed = {
    difficulty: "5",
    problemIdentity: {
      generatorVersion: SKYSCRAPERS_GENERATOR_VERSION,
      seed: "5000132",
      conditions: {
        size: 7,
        readingWeightLimit: 24,
        crossCheckRounds: 1,
        clueKeepRatio: 0,
      },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createSkyscrapersResult(
      {
        elapsedMs: 220_000,
        retractionCount: 1,
        restartCount: 0,
        undoCount: 1,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});

import { _private } from "@/app/game-integration/light-up/PlayableLightUp";
import { createLightUpResult } from "@/games/light-up/play/use-light-up-play";
import { LIGHT_UP_GENERATOR_VERSION } from "@/games/light-up/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    whiteCellCount: 58,
    basicRoundCount: 12,
    singleLookaheadStallCount: 1,
    chainStallCount: 1,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: {
      generatorVersion: LIGHT_UP_GENERATOR_VERSION,
      seed: "4001970",
      conditions: {
        size: 10,
        blackDensity: 0.25,
        pointSymmetric: true,
        clueRemovalCheck: "reading",
        clueKeepRatio: 0.3,
      },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createLightUpResult(
      {
        elapsedMs: 220_000,
        removedBulbCount: 1,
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

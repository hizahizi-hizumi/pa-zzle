import { _private } from "@/app/game-integration/tents/PlayableTents";
import { createTentsResult } from "@/games/tents/play/use-tents-play";
import { TENTS_GENERATOR_VERSION } from "@/games/tents/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    treeCount: 18,
    basicRoundCount: 8,
    stallCount: 6,
    combiningStallCount: 2,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: {
      generatorVersion: TENTS_GENERATOR_VERSION,
      seed: "40001035",
      conditions: { size: 10, treeCount: 18, treePlacement: "shared" },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createTentsResult(
      {
        elapsedMs: 220_000,
        removedTentCount: 1,
        alreadyPitchedRemovedTentCount: 0,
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

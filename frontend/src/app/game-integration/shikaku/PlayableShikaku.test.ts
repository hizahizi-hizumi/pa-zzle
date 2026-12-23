import { _private } from "@/app/game-integration/shikaku/PlayableShikaku";
import { createShikakuResult } from "@/games/shikaku/play/use-shikaku-play";
import { SHIKAKU_GENERATOR_VERSION } from "@/games/shikaku/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    cellCount: 100,
    clueCount: 14,
    oneAheadCount: 1,
    deepLookaheadCount: 0,
    heldReadingCount: 4,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: {
      generatorVersion: SHIKAKU_GENERATOR_VERSION,
      seed: "4001970",
      conditions: { rows: 10, columns: 10, areaProfile: "large" },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createShikakuResult(
      {
        elapsedMs: 220_000,
        misplacedRectangleCount: 1,
        moveCount: 40,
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

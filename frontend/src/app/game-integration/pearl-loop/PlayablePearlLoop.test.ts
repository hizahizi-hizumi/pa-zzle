import { _private } from "@/app/game-integration/pearl-loop/PlayablePearlLoop";
import { createPearlLoopResult } from "@/games/pearl-loop/play/use-pearl-loop-play";
import { PEARL_LOOP_GENERATOR_VERSION } from "@/games/pearl-loop/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    threadCount: 54,
    pearlCount: 17,
    roundCount: 24,
    stallCount: 6,
    lookaheadCount: 1,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: {
      generatorVersion: PEARL_LOOP_GENERATOR_VERSION,
      seed: "40015027",
      conditions: { columns: 8, rows: 9 },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createPearlLoopResult(
      { elapsedMs: 220_000, restartCount: 0, undoCount: 1 },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});

import { _private } from "@/app/game-integration/loop-puzzle/PlayableLoopPuzzle";
import { createLoopPuzzleResult } from "@/games/loop-puzzle/play/use-loop-puzzle-play";
import { LOOP_PUZZLE_GENERATOR_VERSION } from "@/games/loop-puzzle/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    lineCount: 68,
    basicStallCount: 13,
    lookaheadStallCount: 2,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: {
      generatorVersion: LOOP_PUZZLE_GENERATOR_VERSION,
      seed: "4000011",
      conditions: {
        columns: 7,
        rows: 9,
        enclosedRatio: 0.65,
        clueRemovalCheck: "two-steps",
        clueRatio: 0.4,
      },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createLoopPuzzleResult(
      {
        elapsedMs: 220_000,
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

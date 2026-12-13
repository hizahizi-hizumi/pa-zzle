import { _private } from "@/app/game-integration/hitofude-puzzle/PlayableHitofudePuzzle";
import { createHitofudePuzzleResult } from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import { createHitofudePuzzleProblemIdentity } from "@/games/hitofude-puzzle/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    openCellCount: 55,
    assumptionCount: 3,
    refutationStepCount: 22,
    longestRefutationLength: 9,
    fatalBranchCount: 12,
  };
  const completed = {
    difficulty: "5",
    problemIdentity: createHitofudePuzzleProblemIdentity(8, 4, 16),
    startedAt: 1_000,
    completedAt: 129_500,
    result: createHitofudePuzzleResult(
      {
        elapsedMs: 128_500,
        backtrackCount: 3,
        retractedCellCount: 20,
        undoCount: 2,
        restartCount: 1,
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

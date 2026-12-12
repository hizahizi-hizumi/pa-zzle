import { _private } from "@/app/game-integration/magic-square/PlayableMagicSquare";
import { createMagicSquareResult } from "@/games/magic-square/play/use-magic-square-play";
import { selectMagicSquareProblemForDifficulty } from "@/games/magic-square/problem-selection";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const { identity, workload } = selectMagicSquareProblemForDifficulty(
    "3",
    "playable-magic-square",
  );
  const completed = {
    difficulty: "3",
    problemIdentity: identity,
    startedAt: 1_000,
    completedAt: 121_000,
    result: createMagicSquareResult(
      {
        elapsedMs: 120_000,
        correctionCount: 1,
        undoCount: 2,
        restartCount: 0,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});

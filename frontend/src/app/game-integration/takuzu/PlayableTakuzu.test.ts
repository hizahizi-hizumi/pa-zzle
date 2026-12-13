import { _private } from "@/app/game-integration/takuzu/PlayableTakuzu";
import { createTakuzuResult } from "@/games/takuzu/play/use-takuzu-play";
import { createTakuzuProblemIdentity } from "@/games/takuzu/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    emptyCellCount: 46,
    roundCount: 18,
    lineReadingRoundCount: 2,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: createTakuzuProblemIdentity("duplicate-avoidance", 2, 160),
    startedAt: 1_000,
    completedAt: 221_000,
    result: createTakuzuResult(
      {
        elapsedMs: 220_000,
        correctionCount: 1,
        restartCount: 0,
        undoCount: 1,
        inputCount: 70,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});

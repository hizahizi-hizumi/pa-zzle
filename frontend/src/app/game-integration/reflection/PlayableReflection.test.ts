import { _private } from "@/app/game-integration/reflection/PlayableReflection";
import { createReflectionResult } from "@/games/reflection/play/use-reflection-play";
import { createReflectionProblemIdentity } from "@/games/reflection/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    pieceCount: 11,
    clueCount: 24,
    propagationRoundCount: 15,
    assumptionTestCount: 8,
    trialMoveCount: null,
  };
  const completed = {
    difficulty: "5",
    problemIdentity: createReflectionProblemIdentity(6, 11, 3),
    startedAt: 1_000,
    completedAt: 120_000,
    result: createReflectionResult(
      {
        elapsedMs: 119_000,
        relocationCount: 2,
        restartCount: 0,
        laserCheckCount: 12,
        inputCount: 30,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});

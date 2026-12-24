import { _private } from "@/app/game-integration/make-24/PlayableMake24";
import { createMake24Result } from "@/games/make-24/play/use-make-24-play";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    formStage: 3,
    averageFirstCalculationMisses: 7,
    writtenTokenCount: 9,
  } as const;
  const completed = {
    difficulty: "4",
    problemIdentity: createMake24ProblemIdentity({ numbers: [1, 3, 8, 10] }),
    startedAt: 1_000,
    completedAt: 41_000,
    result: createMake24Result(
      {
        expression: {
          kind: "operation",
          left: {
            kind: "operation",
            left: {
              kind: "operation",
              left: { kind: "number", value: 10 },
              operator: "subtract",
              right: { kind: "number", value: 1 },
            },
            operator: "multiply",
            right: { kind: "number", value: 8 },
          },
          operator: "divide",
          right: { kind: "number", value: 3 },
        },
        elapsedMs: 40_000,
        missedTargetCount: 1,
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

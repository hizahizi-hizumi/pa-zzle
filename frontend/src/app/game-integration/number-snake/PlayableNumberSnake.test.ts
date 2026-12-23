import { _private } from "@/app/game-integration/number-snake/PlayableNumberSnake";
import { createNumberSnakeResult } from "@/games/number-snake/play/use-number-snake-play";
import { NUMBER_SNAKE_GENERATOR_VERSION } from "@/games/number-snake/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    hiddenNumberCount: 39,
    cellReadingCount: 1,
    immediateContradictionCount: 3,
    lookaheadCount: 1,
    heldNumberCount: 2,
  };
  const completed = {
    difficulty: "4",
    problemIdentity: {
      generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
      seed: "7",
      conditions: { size: 8, keepRatio: 0.4, hiddenRunLimit: 5 },
    },
    startedAt: 1_000,
    completedAt: 221_000,
    result: createNumberSnakeResult(
      {
        elapsedMs: 220_000,
        withdrawalCount: 1,
        undoCount: 1,
        restartCount: 0,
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

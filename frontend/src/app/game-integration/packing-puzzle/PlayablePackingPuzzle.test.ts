import { _private } from "@/app/game-integration/packing-puzzle/PlayablePackingPuzzle";
import { createPackingPuzzleResult } from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import { PACKING_PUZZLE_GENERATOR_VERSION } from "@/games/packing-puzzle/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = { pieceCount: 4, rotationCount: 8 };
  const completed = {
    difficulty: "1",
    problemIdentity: {
      generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
      seed: "AAAB#/AABBB/DD##C/DDCCC",
      conditions: { initialRotations: [3, 2, 1, 0] },
    },
    startedAt: 1_000,
    completedAt: 61_000,
    result: createPackingPuzzleResult(
      { elapsedMs: 60_000, placeCount: 4, returnCount: 0, restartCount: 0 },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});

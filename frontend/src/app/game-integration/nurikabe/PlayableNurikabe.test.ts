import { _private } from "@/app/game-integration/nurikabe/PlayableNurikabe";
import { createNurikabeResult } from "@/games/nurikabe/play/use-nurikabe-play";
import { NURIKABE_GENERATOR_VERSION } from "@/games/nurikabe/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = { seaCellCount: 34, roundCount: 10, hardRoundCount: 2 };
  const completed = {
    difficulty: "2",
    problemIdentity: {
      generatorVersion: NURIKABE_GENERATOR_VERSION,
      seed: "..........5.2.........1.........1..1..2.3........",
      conditions: { width: 7, height: 7 },
    },
    startedAt: 1_000,
    completedAt: 131_000,
    result: createNurikabeResult(
      {
        elapsedMs: 130_000,
        seaErasureCount: 2,
        restartCount: 0,
        undoCount: 1,
        strokeCount: 40,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});

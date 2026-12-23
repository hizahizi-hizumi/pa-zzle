import { _private } from "@/app/game-integration/line-connect/PlayableLineConnect";
import { createLineConnectResult } from "@/games/line-connect/play/use-line-connect-play";
import { selectLineConnectProblemForDifficulty } from "@/games/line-connect/problem-selection";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const { identity, workload } = selectLineConnectProblemForDifficulty(
    "4",
    "record",
  );
  const completed = {
    difficulty: "4",
    problemIdentity: identity,
    startedAt: 1_000,
    completedAt: 221_000,
    result: createLineConnectResult(
      {
        elapsedMs: 220_000,
        rerouteCount: 1,
        undoCount: 1,
        restartCount: 0,
        inputCount: 20,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});

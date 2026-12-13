import { _private } from "@/app/game-integration/fukumenzan/PlayableFukumenzan";
import { createFukumenzanResult } from "@/games/fukumenzan/play/use-fukumenzan-play";
import { createFukumenzanProblemIdentity } from "@/games/fukumenzan/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = { letterCount: 8, letterCellCount: 15, splitCount: 1 };
  const completed = {
    difficulty: "4",
    problemIdentity: createFukumenzanProblemIdentity({
      addends: ["SEND", "MORE"],
      result: "MONEY",
    }),
    startedAt: 1_000,
    completedAt: 241_000,
    result: createFukumenzanResult(
      {
        elapsedMs: 240_000,
        undoCount: 1,
        restartCount: 0,
        placeCount: 9,
        returnCount: 1,
        noteToggleCount: 6,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});

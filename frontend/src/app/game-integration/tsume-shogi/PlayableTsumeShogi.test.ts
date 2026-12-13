import { _private } from "@/app/game-integration/tsume-shogi/PlayableTsumeShogi";
import { createTsumeShogiResult } from "@/games/tsume-shogi/play/use-tsume-shogi-play";
import { createTsumeShogiProblemIdentity } from "@/games/tsume-shogi/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    plies: 5,
    rootChecks: 12,
    plausibleWrong: 13,
    deepDecoyCount: 8,
  };
  const poolReference = { poolVersion: "1", problemId: "5-17" };
  const completed = {
    difficulty: "5",
    problemIdentity: createTsumeShogiProblemIdentity(5, 50, {
      minimum: 10,
      maximum: 99,
    }),
    startedAt: 1_000,
    completedAt: 173_800,
    result: createTsumeShogiResult(
      {
        elapsedMs: 172_800,
        wrongCheckCount: 1,
        refutationViewCount: 2,
        returnCount: 1,
        undoCount: 1,
        restartCount: 0,
        illegalInputCount: 3,
        inputCount: 20,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量と、遊んだ問題の問題集の位置を記録に残すこと", () => {
    const record = createPlayRecord(completed, poolReference);

    expect(record.payload.workload).toEqual(workload);
    expect(record.payload.poolReference).toEqual(poolReference);
  });
});

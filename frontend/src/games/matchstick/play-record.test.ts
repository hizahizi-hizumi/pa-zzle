import { createProblemId } from "@pa-zzle/shared/problem-id";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  _private,
  createMatchstickPlayRecord,
  isMatchstickPlayRecord,
  matchstickPlayRecordDefinition,
  restoreMatchstickRecordedResult,
} from "@/games/matchstick/play-record";
import type { MatchstickProblemIdentity } from "@/games/matchstick/problem/problem";

const { getMatchstickPlayRecordScore, getMatchstickPlayRecordTimeDelta } =
  _private;

const performance = {
  elapsedMs: 90_000,
  missedPlacementCount: 2,
};
/** 基準時間は 12秒 + 2×2秒 + 10×3秒 + 20×0.7秒 = 60秒。 */
const workload = {
  moveLimit: 2,
  calculationCount: 10,
  unfilteredCalculationCount: 20,
} as const;

const problemIdentity: MatchstickProblemIdentity = {
  generatorVersion: "1",
  seed: "10+7=6",
  conditions: { moveLimit: 2 },
};

const record = createMatchstickPlayRecord({
  difficulty: "3",
  problemIdentity,
  startedAt: 1_000,
  completedAt: 91_000,
  result: { ...performance, workload },
});

function withPayload(change: Record<string, unknown>): PlayRecord {
  return { ...record, payload: { ...record.payload, ...change } };
}

describe("createMatchstickPlayRecord", () => {
  test("評価値を保存せず、評価元の事実だけを保存用記録へ写すこと", () => {
    const { payloadVersion, payload } = record;

    expect(payloadVersion).toBe(1);
    expect(payload).toEqual({
      difficulty: "3",
      problemIdentity,
      workload,
      performance,
    });
  });

  test("結果画面の URL に載る記録の ID に、始めの式を入れないこと", () => {
    const { id } = record;

    expect(id).toBe(
      `matchstick:1000:91000:${createProblemId(problemIdentity)}`,
    );
  });
});

test("保存した事実から、今の評価と比較指標を導くこと", () => {
  const score = getMatchstickPlayRecordScore(record);
  const timeDelta = getMatchstickPlayRecordTimeDelta(record);
  const missedPlacementCount =
    matchstickPlayRecordDefinition.personalBestMetrics
      .find(({ id }) => id === "missed-placement-count")
      ?.getValue(record);

  expect(score).toBe(78);
  expect(timeDelta).toBe(30_000);
  expect(missedPlacementCount).toBe(2);
});

test("難易度を自己ベストの比較単位にし、外した回数をミスとしてクリアの成績に入れること", () => {
  const comparisonKey = matchstickPlayRecordDefinition.getComparisonKey(record);
  const clearPerformance =
    matchstickPlayRecordDefinition.getClearPerformance(record);

  expect(comparisonKey).toBe("3");
  expect(clearPerformance).toEqual({ elapsedMs: 90_000, mistakeCount: 2 });
});

describe("isMatchstickPlayRecord", () => {
  test("保存用記録をマッチ棒パズルの記録として認めること", () => {
    const recognized = isMatchstickPlayRecord(record);

    expect(recognized).toBe(true);
  });

  const invalidRecords: [string, PlayRecord][] = [
    ["別のゲーム", { ...record, gameId: "make-24" }],
    ["未知の payload 版", { ...record, payloadVersion: 2 }],
    ["未知の難易度", withPayload({ difficulty: "6" })],
    ["問題の identity の欠落", withPayload({ problemIdentity: null })],
    [
      "負の外した回数",
      withPayload({
        performance: { ...performance, missedPlacementCount: -1 },
      }),
    ],
    ["問題の量の欠落", withPayload({ workload: null })],
    [
      "問題の量の一部の欠落",
      withPayload({ workload: { moveLimit: 2, calculationCount: 10 } }),
    ],
  ];

  test.each(invalidRecords)(
    "不正な記録を認めないこと: %s",
    (_name, invalid) => {
      const recognized = isMatchstickPlayRecord(invalid);
      const score = getMatchstickPlayRecordScore(invalid);

      expect(recognized).toBe(false);
      expect(score).toBeNull();
    },
  );
});

describe("restoreMatchstickRecordedResult", () => {
  test("今の版の記録から、結果を作り直すこと", () => {
    const recorded = restoreMatchstickRecordedResult(record);

    expect(recorded).toMatchObject({
      difficulty: "3",
      problemIdentity,
      result: {
        ...performance,
        workload,
        timeDeltaMs: 30_000,
        score: { total: 78 },
      },
    });
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: {
        generatorVersion: "0",
        seed: "older-generator-seed",
        conditions: {},
      },
    });

    test("記録として読み込んで評価し、結果は作り直さないこと", () => {
      const score = getMatchstickPlayRecordScore(olderRecord);
      const restored = restoreMatchstickRecordedResult(olderRecord);

      expect(score).toBe(78);
      expect(restored).toBeNull();
    });
  });
});

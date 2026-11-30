import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import { createMagicSquareResult } from "@/games/magic-square/play/use-magic-square-play";
import {
  _private,
  createMagicSquarePlayRecord,
  isMagicSquarePlayRecord,
  magicSquarePlayRecordDefinition,
  restoreMagicSquareRecordedResult,
} from "@/games/magic-square/play-record";
import {
  listMagicSquarePoolEntries,
  restoreMagicSquarePoolEntry,
  toMagicSquarePoolIdentity,
} from "@/games/magic-square/problem/problem-pool";

const { getMagicSquarePlayRecordScore, getMagicSquarePlayRecordTimeDelta } =
  _private;

const problemIdentity = toMagicSquarePoolIdentity(
  listMagicSquarePoolEntries("1")[0]!,
);

// 基準時間は 10 + 16×1.5 + 8×4 = 66秒。
const workload = {
  cellCount: 16,
  emptyCellCount: 8,
  stuckPlaceCount: 0,
  tier3PlaceCount: 0,
  stuckSweepTotal: 0,
};

const performance = {
  elapsedMs: 79_200,
  correctionCount: 2,
  undoCount: 1,
  restartCount: 0,
};

const record = createMagicSquarePlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 80_200,
  result: performance,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

/** 作業の量に空きマスの数だけを持つ、前の版の作業の量。 */
const workloadBeforeV4 = { emptyCellCount: 8 };

/** 作業の量に空きマスの数だけを持ち、置き直しを今と同じ数え方で保存した版 3 の記録。 */
const thirdVersionRecord = {
  ...withPayload({ workload: workloadBeforeV4 }),
  payloadVersion: 3,
};

/** 置き直しを、今と違う数え方で `correctionCount` として保存した版 2 の記録。 */
const secondVersionRecord = { ...thirdVersionRecord, payloadVersion: 2 };

/** 置き直しを `withdrawalCount` として、今と違う数え方で保存した版 1 の記録。 */
const firstVersionRecord = {
  ...thirdVersionRecord,
  payloadVersion: 1,
  payload: {
    ...thirdVersionRecord.payload,
    performance: {
      elapsedMs: 79_200,
      withdrawalCount: 2,
      undoCount: 1,
      restartCount: 0,
    },
  },
};

describe("createMagicSquarePlayRecord", () => {
  test("完了プレイと遊んだ問題の事実だけを保存用記録へ写すこと", () => {
    const { payload } = record;

    expect(payload).toEqual({
      difficulty: "1",
      problemIdentity,
      workload,
      performance,
    });
    expect(payload.problemIdentity).not.toBe(problemIdentity);
  });
});

describe("getMagicSquarePlayRecordScore", () => {
  test("保存した事実から現在のプレイ評価を導出すること", () => {
    const score = getMagicSquarePlayRecordScore(record);

    // 速さは 70 × (1 − 13.2/66) = 56点、正確さは 30 − 2×3 = 24点。
    expect(score).toBe(80);
  });
});

describe("getMagicSquarePlayRecordTimeDelta", () => {
  test("保存した作業の量から基準時間との差を導出すること", () => {
    const timeDeltaMs = getMagicSquarePlayRecordTimeDelta(record);

    expect(timeDeltaMs).toBe(13_200);
  });
});

describe("isMagicSquarePlayRecord", () => {
  const validCases = [
    ["作成した記録", record],
    ["版 1 の記録", firstVersionRecord],
    ["版 2 の記録", secondVersionRecord],
    ["版 3 の記録", thirdVersionRecord],
    [
      "生成器の版が今と違う記録",
      withPayload({
        problemIdentity: {
          generatorVersion: "0",
          seed: "old",
          conditions: { size: 4 },
        },
      }),
    ],
  ] as const;

  const invalidCases = [
    ["別のゲームの記録", { ...record, gameId: "nanpure" }],
    ["未知の payload の版", { ...record, payloadVersion: 5 }],
    ["未知の難易度", withPayload({ difficulty: "6" })],
    ["作業の量の無い記録", withPayload({ workload: undefined })],
    [
      "作業の量に空きマスの数だけを持つ今の版の記録",
      withPayload({ workload: workloadBeforeV4 }),
    ],
    [
      "空きマスの数が問題と合わない作業の量の記録",
      withPayload({ workload: { ...workload, emptyCellCount: 9 } }),
    ],
    [
      "盤面のマスの数が問題と合わない作業の量の記録",
      withPayload({ workload: { ...workload, cellCount: 25 } }),
    ],
    [
      "空きマスの数が問題と合わない版 3 の記録",
      {
        ...thirdVersionRecord,
        payload: {
          ...thirdVersionRecord.payload,
          workload: { emptyCellCount: 9 },
        },
      },
    ],
    [
      "置き直しの回数が負の記録",
      withPayload({ performance: { ...performance, correctionCount: -1 } }),
    ],
    [
      "置き直しの回数を版 1 の項目で持つ今の版の記録",
      withPayload({ performance: firstVersionRecord.payload.performance }),
    ],
    [
      "経過時間の無い記録",
      withPayload({ performance: { ...performance, elapsedMs: undefined } }),
    ],
  ] as const;

  test.each(validCases)("%sを読み込むこと", (_, value) => {
    const valid = isMagicSquarePlayRecord(value);

    expect(valid).toBe(true);
  });

  test.each(invalidCases)("%sを読み込まないこと", (_, value) => {
    const valid = isMagicSquarePlayRecord(value);

    expect(valid).toBe(false);
  });
});

describe("restoreMagicSquareRecordedResult", () => {
  const otherVersionRecord = withPayload({
    problemIdentity: { generatorVersion: "0", seed: "old", conditions: {} },
  });
  const recordWithExtraFields = withPayload({
    workload: { ...workload, extra: "workload" },
    performance: { ...performance, extra: "performance" },
  });

  test("今の版の記録から、プレイ中と同じ結果を作り直すこと", () => {
    const restored = restoreMagicSquareRecordedResult(record);

    expect({
      difficulty: restored?.difficulty,
      problemIdentity: restored?.problemIdentity,
      score: restored?.result.score.total,
      timeDeltaMs: restored?.result.timeDeltaMs,
      correctionCount: restored?.result.correctionCount,
    }).toEqual({
      difficulty: "1",
      problemIdentity,
      score: 80,
      timeDeltaMs: 13_200,
      correctionCount: 2,
    });
  });

  test("読み戻した作業の量とプレイの事実のうち、評価に使う項目だけを結果へ写すこと", () => {
    const restored = restoreMagicSquareRecordedResult(recordWithExtraFields);

    expect([
      restored?.result.workload,
      Object.hasOwn(restored?.result ?? {}, "extra"),
    ]).toEqual([workload, false]);
  });

  test.each([
    ["生成器の版が今と違う記録", otherVersionRecord],
    ["版 1 の記録", firstVersionRecord],
    ["版 2 の記録", secondVersionRecord],
    ["版 3 の記録", thirdVersionRecord],
  ] as const)("%sからは作り直さないこと", (_, value) => {
    const restored = restoreMagicSquareRecordedResult(value);

    expect(restored).toBeNull();
  });
});

describe("結果画面と記録の比較値", () => {
  /** 組を突き合わせて読む所のある、L4 の問題集の問題。 */
  const readingProblem = restoreMagicSquarePoolEntry(
    listMagicSquarePoolEntries("4")[0]!,
  );
  const readingWorkload = readingProblem.workload;
  const readingPerformance = { ...performance, elapsedMs: 300_000 };
  const readingRecord = createMagicSquarePlayRecord({
    difficulty: "4",
    problemIdentity: readingProblem.identity,
    workload: readingWorkload,
    startedAt: 1_000,
    completedAt: 301_000,
    result: readingPerformance,
  });

  test("読みの量のある問題でも、クリア直後の結果・記録の指標・記録から作り直した結果で、評価点と基準時間との差が同じこと", () => {
    const played = createMagicSquareResult(readingPerformance, readingWorkload);
    const restored = restoreMagicSquareRecordedResult(readingRecord)?.result;
    const metrics = ["play-score", "time-delta-ms"].map((metricId) =>
      getPlayRecordMetricValue(
        readingRecord,
        magicSquarePlayRecordDefinition,
        metricId,
      ),
    );

    expect([[restored?.score.total, restored?.timeDeltaMs], metrics]).toEqual([
      [played.score.total, played.timeDeltaMs],
      [played.score.total, played.timeDeltaMs],
    ]);
  });
});

describe("magicSquarePlayRecordDefinition", () => {
  const cases = [
    ["play-score", 80],
    ["time-delta-ms", 13_200],
    ["correction-count", 2],
  ] as const;

  test.each(cases)(
    "%s の指標を保存した事実から求めること",
    (metricId, expected) => {
      const value = getPlayRecordMetricValue(
        record,
        magicSquarePlayRecordDefinition,
        metricId,
      );

      expect(value).toBe(expected);
    },
  );

  test.each([
    ["版 1", firstVersionRecord],
    ["版 2", secondVersionRecord],
    ["版 3", thirdVersionRecord],
  ] as const)("%sの記録は、どの指標にも使わないこと", (_, value) => {
    const values = ["play-score", "time-delta-ms", "correction-count"].map(
      (metricId) =>
        getPlayRecordMetricValue(
          value,
          magicSquarePlayRecordDefinition,
          metricId,
        ),
    );

    expect(values).toEqual([null, null, null]);
  });

  test("難易度ごとに自己ベストを比べること", () => {
    const key = magicSquarePlayRecordDefinition.getComparisonKey(record);

    expect(key).toBe("1");
  });

  test("クリアの成績に経過時間だけを返すこと", () => {
    const performanceOfClear =
      magicSquarePlayRecordDefinition.getClearPerformance(record);

    expect(performanceOfClear).toEqual({ elapsedMs: 79_200 });
  });
});

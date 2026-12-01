import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import { createFukumenzanResult } from "@/games/fukumenzan/play/use-fukumenzan-play";
import {
  createFukumenzanPlayRecord,
  fukumenzanPlayRecordDefinition,
  getFukumenzanPlayRecordScore,
  getFukumenzanPlayRecordTimeDelta,
  isFukumenzanPlayRecord,
  restoreFukumenzanRecordedResult,
} from "@/games/fukumenzan/play-record";
import { createFukumenzanProblemIdentity } from "@/games/fukumenzan/problem/problem";

const problemIdentity = createFukumenzanProblemIdentity({
  addends: ["BYK", "KTK"],
  result: "TKHH",
});

// 基準時間は 20 + 5×(10 + 12×0.75) + 10×1 = 125秒、0点は 375秒。
const workload = { letterCount: 5, letterCellCount: 10, splitCount: 0 };

// 速さは 100 × (1 − 25秒 / 250秒) = 90点。
const performance = {
  elapsedMs: 150_000,
  undoCount: 2,
  restartCount: 1,
  placeCount: 7,
  returnCount: 1,
  noteToggleCount: 12,
};
const expectedScore = 90;
const expectedTimeDeltaMs = 25_000;

const record = createFukumenzanPlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 127_000,
  result: performance,
});

const olderProblemIdentity = {
  generatorVersion: "0",
  seed: "BYK+KTK=TKHH",
  conditions: {},
};

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

/** メモが × を付ける形で、成績に × の付け外しの回数を持つ記録の成績。 */
const { noteToggleCount, ...performanceBeforeCandidates } = performance;
const crossPerformance = {
  ...performanceBeforeCandidates,
  crossToggleCount: noteToggleCount,
};

/** メモが × を付ける形の、版2の記録。 */
const version2Record = {
  ...record,
  payloadVersion: 2,
  payload: { ...record.payload, performance: crossPerformance },
};

/** 作業の量に場合分けの回数を持たない、版1の記録。 */
function createVersion1Record(difficulty: string) {
  return {
    ...record,
    payloadVersion: 1,
    payload: {
      ...record.payload,
      difficulty,
      workload: { letterCount: 5, letterCellCount: 10 },
      performance: crossPerformance,
    },
  };
}

describe("createFukumenzanPlayRecord", () => {
  test("完了プレイと遊んだ問題の事実だけを保存用記録へ写すこと", () => {
    const { id, gameId, payloadVersion, payload } = record;

    expect({ id, gameId, payloadVersion }).toEqual({
      id: "fukumenzan:1000:127000:BYK+KTK=TKHH",
      gameId: "fukumenzan",
      payloadVersion: 3,
    });
    expect(payload).toEqual({
      difficulty: "1",
      problemIdentity,
      workload,
      performance,
    });
    expect(payload.problemIdentity).not.toBe(problemIdentity);
  });

  describe("評価を含む結果を渡した場合", () => {
    const recordFromResult = createFukumenzanPlayRecord({
      difficulty: "1",
      problemIdentity,
      workload,
      startedAt: 1_000,
      completedAt: 127_000,
      result: createFukumenzanResult(performance, workload),
    });

    test("評価を保存しないこと", () => {
      const { performance: savedPerformance } = recordFromResult.payload;

      expect(savedPerformance).toEqual(performance);
    });
  });
});

describe("getFukumenzanPlayRecordScore", () => {
  test("保存した事実から現在のプレイ評価を導出すること", () => {
    const score = getFukumenzanPlayRecordScore(record);

    expect(score).toBe(expectedScore);
  });
});

describe("getFukumenzanPlayRecordTimeDelta", () => {
  test("保存した作業の量から基準時間との差を導出すること", () => {
    const timeDeltaMs = getFukumenzanPlayRecordTimeDelta(record);

    expect(timeDeltaMs).toBe(expectedTimeDeltaMs);
  });

  describe("今のレベルの問題集と違う場合分けの回数を保存した記録の場合", () => {
    test("保存した場合分けの回数で基準時間を求めること", () => {
      // 保存した場合分け1回で、基準時間は 125 + 30 = 155秒。
      const timeDeltaMs = getFukumenzanPlayRecordTimeDelta(
        withPayload({
          workload: { letterCount: 5, letterCellCount: 10, splitCount: 1 },
        }),
      );

      expect(timeDeltaMs).toBe(150_000 - 155_000);
    });
  });

  describe("版1の記録の場合", () => {
    test("場合分けの回数を記録のレベルの問題集から補うこと", () => {
      // レベル5は場合分け2回で、基準時間は 125 + 2×30 = 185秒。
      const timeDeltaMs = getFukumenzanPlayRecordTimeDelta(
        createVersion1Record("5"),
      );

      expect(timeDeltaMs).toBe(150_000 - 185_000);
    });
  });
});

describe("isFukumenzanPlayRecord", () => {
  const validCases = [
    ["作成した記録", record],
    [
      "生成器の版が今と違う記録",
      withPayload({ problemIdentity: olderProblemIdentity }),
    ],
    [
      "待ったの回数が盤面操作の回数と同じ記録",
      withPayload({ performance: { ...performance, undoCount: 20 } }),
    ],
    ["作業の量に場合分けの回数が無い版1の記録", createVersion1Record("1")],
    ["メモが × を付ける形の版2の記録", version2Record],
    [
      "今のレベルの問題集と違う場合分けの回数を保存した記録",
      withPayload({
        workload: { letterCount: 5, letterCellCount: 10, splitCount: 1 },
      }),
    ],
    [
      "生成器の版が今と違い、文字の数を式と照らせない記録",
      withPayload({
        problemIdentity: olderProblemIdentity,
        workload: { letterCount: 6, letterCellCount: 12, splitCount: 0 },
      }),
    ],
  ] as const;

  const invalidCases = [
    ["別のゲームの記録", { ...record, gameId: "bridges" }],
    ["未知の payload の版", { ...record, payloadVersion: 4 }],
    ["未知の難易度", withPayload({ difficulty: "6" })],
    [
      "式と合わない条件の identity",
      withPayload({
        problemIdentity: {
          ...problemIdentity,
          conditions: { addendLengths: [3] },
        },
      }),
    ],
    ["作業の量が無い記録", withPayload({ workload: undefined })],
    [
      "版3で場合分けの回数が無い作業の量",
      withPayload({ workload: { letterCount: 5, letterCellCount: 10 } }),
    ],
    [
      "式と合わない文字の数",
      withPayload({
        workload: { letterCount: 6, letterCellCount: 10, splitCount: 0 },
      }),
    ],
    [
      "式と合わない式の文字の数",
      withPayload({
        workload: { letterCount: 5, letterCellCount: 11, splitCount: 0 },
      }),
    ],
    [
      "文字の種類が式の文字の数より多い作業の量",
      withPayload({
        workload: { letterCount: 11, letterCellCount: 10, splitCount: 0 },
      }),
    ],
    [
      "負の経過時間",
      withPayload({ performance: { ...performance, elapsedMs: -1 } }),
    ],
    [
      "盤面操作の回数より多い待ったの回数",
      withPayload({ performance: { ...performance, undoCount: 21 } }),
    ],
    [
      "メモの回数が無い記録",
      withPayload({
        performance: { ...performance, noteToggleCount: undefined },
      }),
    ],
    [
      "版3で × の回数だけを持つ記録",
      withPayload({ performance: crossPerformance }),
    ],
    [
      "版2で × の回数が無い記録",
      { ...version2Record, payload: { ...record.payload, performance } },
    ],
  ] as const;

  test.each(validCases)("%s を読み込むこと", (_, value) => {
    const accepted = isFukumenzanPlayRecord(value);

    expect(accepted).toBe(true);
  });

  test.each(invalidCases)("%s を読み込まないこと", (_, value) => {
    const accepted = isFukumenzanPlayRecord(value);

    expect(accepted).toBe(false);
  });
});

describe("fukumenzanPlayRecordDefinition", () => {
  const metricIds = ["play-score", "time-delta-ms"];

  test("難易度を自己ベストの比較単位として扱うこと", () => {
    const comparisonKey =
      fukumenzanPlayRecordDefinition.getComparisonKey(record);

    expect(comparisonKey).toBe("1");
  });

  test("記録から自己ベストの各指標の値を求めること", () => {
    const values = metricIds.map((metricId) =>
      getPlayRecordMetricValue(
        record,
        fukumenzanPlayRecordDefinition,
        metricId,
      ),
    );

    expect(values).toEqual([expectedScore, expectedTimeDeltaMs]);
  });

  describe("読み込めない記録の場合", () => {
    const brokenRecord = withPayload({ workload: undefined });

    test("評価と自己ベストの値を持たないこと", () => {
      const values = metricIds.map((metricId) =>
        getPlayRecordMetricValue(
          brokenRecord,
          fukumenzanPlayRecordDefinition,
          metricId,
        ),
      );

      expect(values).toEqual([null, null]);
    });
  });
});

describe("restoreFukumenzanRecordedResult", () => {
  describe("今の版の記録の場合", () => {
    test("記録の成績と問題の作業の量から結果を作り直すこと", () => {
      const recorded = restoreFukumenzanRecordedResult(record);

      expect(recorded).toMatchObject({
        difficulty: "1",
        problemIdentity,
        result: {
          ...performance,
          workload,
          speedRule: { fullScoreMs: 125_000, zeroScoreMs: 375_000 },
          timeDeltaMs: expectedTimeDeltaMs,
          score: { total: expectedScore, breakdown: { speed: expectedScore } },
        },
      });
    });
  });

  describe("読み戻した記録に余分な項目がある場合", () => {
    const recordWithExtra = withPayload({
      performance: { ...performance, guessedCount: 4 },
    });

    test("記録の項目だけで結果を作ること", () => {
      const recorded = restoreFukumenzanRecordedResult(recordWithExtra);

      expect(recorded?.result).not.toHaveProperty("guessedCount");
    });
  });

  describe("メモが × を付ける形の版2の記録の場合", () => {
    test("× の付け外しの回数をメモの付け外しの回数として、結果を作り直すこと", () => {
      const recorded = restoreFukumenzanRecordedResult(version2Record);

      expect(recorded?.result).toMatchObject({
        ...performance,
        score: { total: expectedScore },
      });
      expect(recorded?.result).not.toHaveProperty("crossToggleCount");
    });
  });

  describe("版1の記録の場合", () => {
    test("場合分けの回数を持たないので、結果を作らないこと", () => {
      const recorded = restoreFukumenzanRecordedResult(
        createVersion1Record("1"),
      );

      expect(recorded).toBeNull();
    });
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const pastRecord = withPayload({ problemIdentity: olderProblemIdentity });

    test("結果を作らないこと", () => {
      const recorded = restoreFukumenzanRecordedResult(pastRecord);

      expect(recorded).toBeNull();
    });
  });
});

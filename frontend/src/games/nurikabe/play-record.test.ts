import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  _private,
  createNurikabePlayRecord,
  isNurikabePlayRecord,
  nurikabePlayRecordDefinition,
  restoreNurikabeRecordedResult,
} from "@/games/nurikabe/play-record";
import {
  NURIKABE_GENERATOR_VERSION,
  type NurikabeProblemIdentity,
} from "@/games/nurikabe/problem/problem";

const { getNurikabePlayRecordScore, getNurikabePlayRecordTimeDelta } = _private;

const problemIdentity: NurikabeProblemIdentity = {
  generatorVersion: NURIKABE_GENERATOR_VERSION,
  seed: "....4....1...1.......2.............4...4...4...1..2.....1..1...4...2..............3............2.4..",
  conditions: { width: 10, height: 10 },
};

// 基準時間は 221秒。
const workload = { seaCellCount: 58, roundCount: 30, hardRoundCount: 5 };

const performance = {
  elapsedMs: 231_000,
  seaErasureCount: 2,
  restartCount: 0,
  undoCount: 1,
  strokeCount: 40,
};

const record = createNurikabePlayRecord({
  difficulty: "4",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 200_000,
  result: performance,
});

const previousVersionRecord = { ...record, payloadVersion: 1 };

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createNurikabePlayRecord", () => {
  test("完了プレイと遊んだ問題の事実だけを保存用記録へ写すこと", () => {
    const { payload } = record;

    expect(payload).toEqual({
      difficulty: "4",
      problemIdentity: {
        generatorVersion: "2",
        seed: "....4....1...1.......2.............4...4...4...1..2.....1..1...4...2..............3............2.4..",
        conditions: { width: 10, height: 10 },
      },
      workload,
      performance,
    });
    expect(Object.hasOwn(payload.performance, "score")).toBe(false);
    expect(payload.problemIdentity).not.toBe(problemIdentity);
  });
});

describe("getNurikabePlayRecordScore", () => {
  test("保存した事実から現在のプレイ評価を導出すること", () => {
    const score = getNurikabePlayRecordScore(record);

    expect(score).toBe(88);
  });
});

describe("getNurikabePlayRecordTimeDelta", () => {
  test("保存した作業の量から基準時間との差を導出すること", () => {
    const timeDeltaMs = getNurikabePlayRecordTimeDelta(record);

    expect(timeDeltaMs).toBe(10_000);
  });
});

describe("isNurikabePlayRecord", () => {
  const validCases = [
    ["作成した記録", record],
    ["消した壁の数え方が前の版の記録", previousVersionRecord],
    [
      "生成器の版が今と違う記録",
      withPayload({
        problemIdentity: {
          generatorVersion: "0",
          seed: "nk-old",
          conditions: { size: 7 },
        },
      }),
    ],
  ] as const;

  const invalidCases = [
    ["別のゲームの記録", { ...record, gameId: "takuzu" }],
    ["未知の payload の版", { ...record, payloadVersion: 3 }],
    ["未知の難易度", withPayload({ difficulty: "6" })],
    [
      "生成器の版が無い identity",
      withPayload({
        problemIdentity: { ...problemIdentity, generatorVersion: "" },
      }),
    ],
    ["作業の量が無い記録", withPayload({ workload: undefined })],
    [
      "負の経過時間",
      withPayload({ performance: { ...performance, elapsedMs: -1 } }),
    ],
    [
      "整数でない壁を消したマスの数",
      withPayload({ performance: { ...performance, seaErasureCount: 1.5 } }),
    ],
    [
      "押した回数より多い待った回数",
      withPayload({ performance: { ...performance, undoCount: 41 } }),
    ],
    [
      "盤面を戻した回数が無い記録",
      withPayload({ performance: { ...performance, restartCount: undefined } }),
    ],
  ] as const;

  test.each(validCases)("%s を読み込むこと", (_, value) => {
    const accepted = isNurikabePlayRecord(value);

    expect(accepted).toBe(true);
  });

  test.each(invalidCases)("%s を読み込まないこと", (_, value) => {
    const accepted = isNurikabePlayRecord(value);

    expect(accepted).toBe(false);
  });
});

describe("nurikabePlayRecordDefinition", () => {
  const metricIds = ["play-score", "time-delta-ms", "sea-erasure-count"];

  test("難易度を自己ベストの比較単位として扱うこと", () => {
    const comparisonKey = nurikabePlayRecordDefinition.getComparisonKey(record);

    expect(comparisonKey).toBe("4");
  });

  test("図鑑の出来に、クリア時間と、消した壁をミスとして渡すこと", () => {
    const performance =
      nurikabePlayRecordDefinition.getClearPerformance(record);

    expect(performance).toEqual({
      elapsedMs: 231_000,
      mistakeCount: 2,
    });
  });

  test("自己ベストを評価点は高いほど、基準時間との差と壁を消したマスの数は小さいほど良いとして比べること", () => {
    const directions = nurikabePlayRecordDefinition.personalBestMetrics.map(
      ({ id, direction }) => [id, direction],
    );

    expect(directions).toEqual([
      ["play-score", "higher"],
      ["time-delta-ms", "lower"],
      ["sea-erasure-count", "lower"],
    ]);
  });

  test("記録から自己ベストの各指標の値を求めること", () => {
    const values = metricIds.map((metricId) =>
      getPlayRecordMetricValue(record, nurikabePlayRecordDefinition, metricId),
    );

    expect(values).toEqual([88, 10_000, 2]);
  });

  test("消した壁の数え方が前の版の記録は、自己ベストに使わないこと", () => {
    const values = metricIds.map((metricId) =>
      getPlayRecordMetricValue(
        previousVersionRecord,
        nurikabePlayRecordDefinition,
        metricId,
      ),
    );

    expect(values).toEqual([null, null, null]);
  });
});

describe("restoreNurikabeRecordedResult", () => {
  describe("今の版の記録の場合", () => {
    test("記録の成績と問題の作業の量から結果を作り直すこと", () => {
      const recorded = restoreNurikabeRecordedResult(record);

      expect(recorded).toMatchObject({
        difficulty: "4",
        problemIdentity,
        result: {
          ...performance,
          workload,
          timeDeltaMs: 10_000,
          score: { total: 88 },
        },
      });
    });
  });

  describe("消した壁の数え方が前の版の記録の場合", () => {
    test("null を返すこと", () => {
      const recorded = restoreNurikabeRecordedResult(previousVersionRecord);

      expect(recorded).toBeNull();
    });
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const pastRecord = withPayload({
      problemIdentity: {
        generatorVersion: "0",
        seed: "nk-old",
        conditions: { size: 7 },
      },
    });

    test("null を返すこと", () => {
      const recorded = restoreNurikabeRecordedResult(pastRecord);

      expect(recorded).toBeNull();
    });
  });
});

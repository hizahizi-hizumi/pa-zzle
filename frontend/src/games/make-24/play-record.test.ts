import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  createMake24PlayRecord,
  getMake24PlayRecordScore,
  getMake24PlayRecordTimeDelta,
  isMake24PlayRecord,
  make24PlayRecordDefinition,
  restoreMake24RecordedResult,
} from "@/games/make-24/play-record";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";

const problemIdentity = createMake24ProblemIdentity({ numbers: [2, 5, 7, 10] });

const workload = {
  formStage: 1,
  averageFirstCalculationMisses: 3,
  writtenTokenCount: 9,
} as const;

/** (2+10)×(7−5) */
const expression = {
  kind: "operation",
  left: {
    kind: "operation",
    left: { kind: "number", value: 2 },
    operator: "add",
    right: { kind: "number", value: 10 },
  },
  operator: "multiply",
  right: {
    kind: "operation",
    left: { kind: "number", value: 7 },
    operator: "subtract",
    right: { kind: "number", value: 5 },
  },
} as const;

const performance = {
  expression,
  elapsedMs: 74_250,
  missedTargetCount: 2,
  restartCount: 1,
};

const record = createMake24PlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 75_250,
  result: performance,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createMake24PlayRecord", () => {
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

describe("getMake24PlayRecordScore", () => {
  test("保存した事実から今のプレイ評価を導くこと", () => {
    const score = getMake24PlayRecordScore(record);

    expect(score).toBe(50);
  });
});

describe("getMake24PlayRecordTimeDelta", () => {
  test("基準時間との差を返すこと", () => {
    const delta = getMake24PlayRecordTimeDelta(record);

    expect(delta).toBe(49_450);
  });
});

describe("isMake24PlayRecord", () => {
  const cases = [
    ["作った記録", record, true],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    [
      "24以外の答えの回数が無い",
      withPayload({
        performance: { ...performance, missedTargetCount: undefined },
      }),
      false,
    ],
    [
      "盤面を戻した回数が負の",
      withPayload({ performance: { ...performance, restartCount: -1 } }),
      false,
    ],
    [
      "段に無い形の段の",
      withPayload({ workload: { ...workload, formStage: 6 } }),
      false,
    ],
    [
      "最初の計算を外す回数が負の",
      withPayload({
        workload: { ...workload, averageFirstCalculationMisses: -1 },
      }),
      false,
    ],
    [
      "あり得ない式の長さの",
      withPayload({ workload: { ...workload, writtenTokenCount: 8 } }),
      false,
    ],
    [
      "式の無い",
      withPayload({ performance: { ...performance, expression: undefined } }),
      false,
    ],
    [
      "式が24にならない",
      withPayload({
        performance: {
          ...performance,
          expression: { ...expression, operator: "add" },
        },
      }),
      false,
    ],
    [
      "式が問題の数と違う",
      withPayload({
        problemIdentity: createMake24ProblemIdentity({
          numbers: [1, 3, 8, 10],
        }),
      }),
      false,
    ],
    ["別のゲーム", { ...record, gameId: "takuzu" }, false],
    ["知らない版", { ...record, payloadVersion: 2 }, false],
  ] as const;

  test.each(cases)("%s 記録かを判定すること", (_, value, expected) => {
    const result = isMake24PlayRecord(value);

    expect(result).toBe(expected);
  });
});

describe("restoreMake24RecordedResult", () => {
  test("今の版の記録から結果画面の値を作り直すこと", () => {
    const restored = restoreMake24RecordedResult(record);

    expect(restored?.result.score.total).toBe(50);
    expect(restored?.result.missedTargetCount).toBe(2);
    expect(restored?.result.expression).toEqual(expression);
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { ...problemIdentity, generatorVersion: "0" },
    });

    test("記録としては読み、結果画面は作り直さないこと", () => {
      const restored = restoreMake24RecordedResult(olderRecord);

      expect(isMake24PlayRecord(olderRecord)).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("make24PlayRecordDefinition", () => {
  const cases = [
    ["play-score", 50],
    ["time-delta-ms", 49_450],
  ] as const;

  test.each(cases)(
    "%s の指標を保存した事実から求めること",
    (metricId, expected) => {
      const value = getPlayRecordMetricValue(
        record,
        make24PlayRecordDefinition,
        metricId,
      );

      expect(value).toBe(expected);
    },
  );

  test("難易度ごとに自己ベストを比べること", () => {
    const key = make24PlayRecordDefinition.getComparisonKey(record);

    expect(key).toBe("1");
  });

  test("クリアの成績に経過時間だけを返すこと", () => {
    const performanceOfClear =
      make24PlayRecordDefinition.getClearPerformance(record);

    expect(performanceOfClear).toEqual({ elapsedMs: 74_250 });
  });
});

import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  createNumberSnakePlayRecord,
  getNumberSnakePlayRecordScore,
  getNumberSnakePlayRecordTimeDelta,
  isNumberSnakePlayRecord,
  numberSnakePlayRecordDefinition,
  restoreNumberSnakeRecordedResult,
} from "@/games/number-snake/play-record";
import {
  NUMBER_SNAKE_GENERATOR_VERSION,
  type NumberSnakeProblemIdentity,
} from "@/games/number-snake/problem/problem";

const problemIdentity: NumberSnakeProblemIdentity = {
  generatorVersion: NUMBER_SNAKE_GENERATOR_VERSION,
  seed: "2",
  conditions: { size: 5, keepRatio: 0.6, hiddenRunLimit: 2 },
};

// 基準時間は 10 + 20×3 + 1×10 = 80秒。
const workload = {
  hiddenNumberCount: 20,
  cellReadingCount: 0,
  immediateContradictionCount: 1,
  lookaheadCount: 0,
  heldNumberCount: 0,
};

const performance = {
  elapsedMs: 100_000,
  withdrawalCount: 1,
  restartCount: 0,
  undoCount: 1,
  inputCount: 14,
};

const record = createNumberSnakePlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 101_000,
  result: performance,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createNumberSnakePlayRecord", () => {
  test("完了プレイと遊んだ問題の事実だけを保存用記録へ写すこと", () => {
    const { payload } = record;

    expect(payload).toEqual({
      difficulty: "1",
      problemIdentity,
      workload,
      performance,
    });
    expect(Object.hasOwn(payload.performance, "score")).toBe(false);
    expect(payload.problemIdentity).not.toBe(problemIdentity);
  });
});

describe("getNumberSnakePlayRecordScore", () => {
  test("保存した事実から今のプレイ評価を導くこと", () => {
    const score = getNumberSnakePlayRecordScore(record);

    // 速さ 70 × (1 − 20/80) = 52.5 → 53、正確さ 30 − 5 = 25。
    expect(score).toBe(78);
  });
});

describe("getNumberSnakePlayRecordTimeDelta", () => {
  test("基準時間との差を返すこと", () => {
    const delta = getNumberSnakePlayRecordTimeDelta(record);

    expect(delta).toBe(20_000);
  });
});

describe("isNumberSnakePlayRecord", () => {
  const cases = [
    ["作った記録", record, true],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    [
      "盤面を変えた操作より多く数字を外した",
      withPayload({ performance: { ...performance, withdrawalCount: 15 } }),
      false,
    ],
    [
      "置く数字の無い作業の量",
      withPayload({ workload: { ...workload, hiddenNumberCount: 0 } }),
      false,
    ],
    ["別のゲーム", { ...record, gameId: "takuzu" }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isNumberSnakePlayRecord(value);

    expect(result).toBe(expected);
  });
});

describe("restoreNumberSnakeRecordedResult", () => {
  test("今の版の記録から結果画面の値を作り直すこと", () => {
    const restored = restoreNumberSnakeRecordedResult(record);

    expect(restored?.result.score.total).toBe(78);
    expect(restored?.result.withdrawalCount).toBe(1);
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { ...problemIdentity, generatorVersion: "0" },
    });

    test("記録としては読み、結果画面は作り直さないこと", () => {
      const readable = isNumberSnakePlayRecord(olderRecord);
      const restored = restoreNumberSnakeRecordedResult(olderRecord);

      expect(readable).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("numberSnakePlayRecordDefinition", () => {
  const cases = [
    ["play-score", 78],
    ["time-delta-ms", 20_000],
    ["withdrawal-count", 1],
  ] as const;

  test.each(cases)("%s の自己ベストの値を返すこと", (metricId, expected) => {
    const value = getPlayRecordMetricValue(
      record,
      numberSnakePlayRecordDefinition,
      metricId,
    );

    expect(value).toBe(expected);
  });
});

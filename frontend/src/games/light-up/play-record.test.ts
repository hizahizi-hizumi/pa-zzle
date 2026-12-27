import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  createLightUpPlayRecord,
  getLightUpPlayRecordScore,
  getLightUpPlayRecordTimeDelta,
  isLightUpPlayRecord,
  lightUpPlayRecordDefinition,
  restoreLightUpRecordedResult,
} from "@/games/light-up/play-record";
import {
  LIGHT_UP_GENERATOR_VERSION,
  type LightUpProblemIdentity,
} from "@/games/light-up/problem/problem";

const problemIdentity: LightUpProblemIdentity = {
  generatorVersion: LIGHT_UP_GENERATOR_VERSION,
  seed: "1000023",
  conditions: {
    size: 6,
    blackDensity: 0.2,
    pointSymmetric: true,
    clueRemovalCheck: "uniqueness",
    clueKeepRatio: 0.6,
  },
};

// 基準時間は 10 + 28×3 = 94秒。
const workload = {
  whiteCellCount: 28,
  basicRoundCount: 5,
  singleLookaheadStallCount: 1,
  chainStallCount: 0,
};

const performance = {
  elapsedMs: 120_000,
  removedBulbCount: 1,
  restartCount: 0,
  undoCount: 1,
  inputCount: 14,
};

const record = createLightUpPlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 121_000,
  result: performance,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createLightUpPlayRecord", () => {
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

describe("getLightUpPlayRecordScore", () => {
  test("保存した事実から今のプレイ評価を導くこと", () => {
    const score = getLightUpPlayRecordScore(record);

    // 基準時間 10 + 28×2 + 5×3 + 1×15 = 96秒。正確さ 60 − 5 = 55、速さ 40 × (1 − 24/96) = 30。待ったは減点しない。
    expect(score).toBe(85);
  });
});

describe("getLightUpPlayRecordTimeDelta", () => {
  test("基準時間との差を返すこと", () => {
    const delta = getLightUpPlayRecordTimeDelta(record);

    expect(delta).toBe(24_000);
  });
});

describe("isLightUpPlayRecord", () => {
  const cases = [
    ["作った記録", record, true],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    [
      "押した回数より多くカメラを外した",
      withPayload({ performance: { ...performance, removedBulbCount: 15 } }),
      false,
    ],
    [
      "白いマスの無い作業量",
      withPayload({ workload: { ...workload, whiteCellCount: 0 } }),
      false,
    ],
    ["別のゲーム", { ...record, gameId: "takuzu" }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isLightUpPlayRecord(value);

    expect(result).toBe(expected);
  });
});

describe("restoreLightUpRecordedResult", () => {
  test("今の版の記録から結果画面の値を作り直すこと", () => {
    const restored = restoreLightUpRecordedResult(record);

    expect(restored?.result.score.total).toBe(85);
    expect(restored?.result.removedBulbCount).toBe(1);
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { ...problemIdentity, generatorVersion: "0" },
    });

    test("記録としては読み、結果画面は作り直さないこと", () => {
      const restored = restoreLightUpRecordedResult(olderRecord);

      expect(isLightUpPlayRecord(olderRecord)).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("lightUpPlayRecordDefinition", () => {
  const cases = [
    ["play-score", 85],
    ["time-delta-ms", 24_000],
    ["removed-bulb-count", 1],
  ] as const;

  test.each(cases)("%s の自己ベストの値を返すこと", (metricId, expected) => {
    const value = getPlayRecordMetricValue(
      record,
      lightUpPlayRecordDefinition,
      metricId,
    );

    expect(value).toBe(expected);
  });
});

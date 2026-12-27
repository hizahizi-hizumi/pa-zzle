import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  createSkyscrapersPlayRecord,
  isSkyscrapersPlayRecord,
  restoreSkyscrapersRecordedResult,
  skyscrapersPlayRecordDefinition,
} from "@/games/skyscrapers/play-record";
import {
  SKYSCRAPERS_GENERATOR_VERSION,
  type SkyscrapersProblemIdentity,
} from "@/games/skyscrapers/problem/problem";

const problemIdentity: SkyscrapersProblemIdentity = {
  generatorVersion: SKYSCRAPERS_GENERATOR_VERSION,
  seed: "1000104",
  conditions: {
    size: 4,
    readingWeightLimit: 4,
    crossCheckRounds: 0,
    clueKeepRatio: 0.4,
  },
};

const workload = {
  buildingCount: 16,
  lightStallCount: 3,
  heavyStallCount: 0,
  crossCheckCount: 0,
};

// 基準時間は 10 + 16×4 + 3×10 = 104秒。その1.2倍で解き、2棟を建て直した。
const performance = {
  elapsedMs: 124_800,
  retractionCount: 2,
  undoCount: 1,
  restartCount: 0,
};
const expectedScore = 60 + 15;

const record = createSkyscrapersPlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 125_800,
  result: performance,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createSkyscrapersPlayRecord", () => {
  test("完了プレイと遊んだ問題の事実だけを保存用記録へ写すこと", () => {
    const { payload } = record;

    expect(payload).toEqual({
      difficulty: "1",
      problemIdentity,
      workload,
      performance,
    });
  });
});

describe("isSkyscrapersPlayRecord", () => {
  const cases = [
    ["作った記録", record, true],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    [
      "建て直しの数の無い成績",
      withPayload({ performance: { ...performance, retractionCount: null } }),
      false,
    ],
    [
      "建てるビルの無い作業量",
      withPayload({ workload: { ...workload, buildingCount: 0 } }),
      false,
    ],
    ["別のゲーム", { ...record, gameId: "takuzu" }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isSkyscrapersPlayRecord(value);

    expect(result).toBe(expected);
  });
});

describe("restoreSkyscrapersRecordedResult", () => {
  test("今の版の記録から結果画面の値を作り直すこと", () => {
    const restored = restoreSkyscrapersRecordedResult(record);

    expect(restored?.result.score.total).toBe(expectedScore);
    expect(restored?.result.retractionCount).toBe(2);
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { ...problemIdentity, generatorVersion: "0" },
    });

    test("記録としては読み、結果画面は作り直さないこと", () => {
      const readable = isSkyscrapersPlayRecord(olderRecord);
      const restored = restoreSkyscrapersRecordedResult(olderRecord);

      expect(readable).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("skyscrapersPlayRecordDefinition", () => {
  const cases = [
    ["play-score", expectedScore],
    ["time-delta-ms", 20_800],
    ["retraction-count", 2],
  ] as const;

  test.each(cases)("%s の自己ベストの値を返すこと", (metricId, expected) => {
    const value = getPlayRecordMetricValue(
      record,
      skyscrapersPlayRecordDefinition,
      metricId,
    );

    expect(value).toBe(expected);
  });
});

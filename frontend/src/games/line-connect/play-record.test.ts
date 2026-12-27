import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  createLineConnectPlayRecord,
  getLineConnectPlayRecordScore,
  getLineConnectPlayRecordTimeDelta,
  isLineConnectPlayRecord,
  lineConnectPlayRecordDefinition,
  restoreLineConnectRecordedResult,
} from "@/games/line-connect/play-record";
import {
  LINE_CONNECT_GENERATOR_VERSION,
  type LineConnectProblemIdentity,
} from "@/games/line-connect/problem/problem";

const problemIdentity: LineConnectProblemIdentity = {
  generatorVersion: LINE_CONNECT_GENERATOR_VERSION,
  seed: "seed",
  conditions: {
    width: 5,
    height: 6,
    lineCount: 4,
    readingDepthLimit: 6,
    deepeningStepCount: 0,
  },
};

const workload = {
  cellCount: 30,
  lineCount: 4,
  readingCount: 0,
  lookaheadCount: 0,
};

// 基準時間は 10 + 30×1 + 4×3 = 52秒。その1.5倍で解いた。
const performance = {
  elapsedMs: 78_000,
  rerouteCount: 1,
  restartCount: 0,
  undoCount: 1,
  inputCount: 9,
};

const record = createLineConnectPlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 79_000,
  result: performance,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createLineConnectPlayRecord", () => {
  test("完了プレイと遊んだ問題の事実だけを保存用記録へ写すこと", () => {
    const { payload } = record;
    const hasScore = Object.hasOwn(payload.performance, "score");

    expect(payload).toEqual({
      difficulty: "1",
      problemIdentity,
      workload,
      performance,
    });
    expect(hasScore).toBe(false);
    expect(payload.problemIdentity).not.toBe(problemIdentity);
  });
});

describe("getLineConnectPlayRecordScore", () => {
  test("保存した事実から今のプレイ評価を導くこと", () => {
    const score = getLineConnectPlayRecordScore(record);

    // 速さ 70 × (1 − 26/104) = 52.5 → 53、正確さ 30 − 5 = 25。
    expect(score).toBe(78);
  });
});

describe("getLineConnectPlayRecordTimeDelta", () => {
  test("基準時間との差を返すこと", () => {
    const delta = getLineConnectPlayRecordTimeDelta(record);

    expect(delta).toBe(26_000);
  });
});

describe("isLineConnectPlayRecord", () => {
  const cases = [
    ["作った記録", record, true],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    [
      "操作より多く引き直した",
      withPayload({ performance: { ...performance, rerouteCount: 10 } }),
      false,
    ],
    [
      "下書きの線だけの操作を戻して、線の操作より多く待ったをした",
      withPayload({ performance: { ...performance, undoCount: 10 } }),
      true,
    ],
    [
      "マスの無い作業量",
      withPayload({ workload: { ...workload, cellCount: 0 } }),
      false,
    ],
    ["別のゲーム", { ...record, gameId: "takuzu" }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isLineConnectPlayRecord(value);

    expect(result).toBe(expected);
  });
});

describe("restoreLineConnectRecordedResult", () => {
  test("今の版の記録から結果画面の値を作り直すこと", () => {
    const restored = restoreLineConnectRecordedResult(record);

    expect(restored?.result.score.total).toBe(78);
    expect(restored?.result.rerouteCount).toBe(1);
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { ...problemIdentity, generatorVersion: "0" },
    });

    test("記録としては読み、結果画面は作り直さないこと", () => {
      const readable = isLineConnectPlayRecord(olderRecord);
      const restored = restoreLineConnectRecordedResult(olderRecord);

      expect(readable).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("lineConnectPlayRecordDefinition", () => {
  const cases = [
    ["play-score", 78],
    ["time-delta-ms", 26_000],
    ["reroute-count", 1],
  ] as const;

  test.each(cases)("%s の自己ベストの値を返すこと", (metricId, expected) => {
    const value = getPlayRecordMetricValue(
      record,
      lineConnectPlayRecordDefinition,
      metricId,
    );

    expect(value).toBe(expected);
  });
});

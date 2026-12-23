import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  _private,
  createShikakuPlayRecord,
  isShikakuPlayRecord,
  restoreShikakuRecordedResult,
  shikakuPlayRecordDefinition,
} from "@/games/shikaku/play-record";
import {
  SHIKAKU_GENERATOR_VERSION,
  type ShikakuProblemIdentity,
} from "@/games/shikaku/problem/problem";

const { getShikakuPlayRecordScore, getShikakuPlayRecordTimeDelta } = _private;

const problemIdentity: ShikakuProblemIdentity = {
  generatorVersion: SHIKAKU_GENERATOR_VERSION,
  seed: "1000023",
  conditions: { rows: 7, columns: 7, areaProfile: "medium" },
};

// 基準時間は 10 + 10×4 + 4×5 = 70秒。
const workload = {
  clueCount: 10,
  basicReadingCount: 4,
  oneAheadCount: 0,
  deepLookaheadCount: 0,
};

const performance = {
  elapsedMs: 120_000,
  misplacedRectangleCount: 1,
  restartCount: 0,
  undoCount: 1,
  moveCount: 14,
};

const record = createShikakuPlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 150_000,
  result: performance,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createShikakuPlayRecord", () => {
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

describe("getShikakuPlayRecordScore", () => {
  test("保存した事実から今のプレイ評価を導くこと", () => {
    const score = getShikakuPlayRecordScore(record);

    // 正確さ 60 × 10/11 = 55、速さ 40 × (1 − 50/70) = 11。待ったは減点しない。
    expect(score).toBe(66);
  });
});

describe("getShikakuPlayRecordTimeDelta", () => {
  test("基準時間との差を返すこと", () => {
    const delta = getShikakuPlayRecordTimeDelta(record);

    expect(delta).toBe(50_000);
  });
});

describe("isShikakuPlayRecord", () => {
  const cases = [
    ["作った記録", record, true],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    [
      "手の数より多く置き違えた",
      withPayload({
        performance: { ...performance, misplacedRectangleCount: 15 },
      }),
      false,
    ],
    [
      "数字の無い作業量",
      withPayload({ workload: { ...workload, clueCount: 0 } }),
      false,
    ],
    ["別のゲーム", { ...record, gameId: "takuzu" }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isShikakuPlayRecord(value);

    expect(result).toBe(expected);
  });
});

describe("restoreShikakuRecordedResult", () => {
  test("今の版の記録から結果画面の値を作り直すこと", () => {
    const restored = restoreShikakuRecordedResult(record);

    expect(restored?.result.score.total).toBe(66);
    expect(restored?.result.misplacedRectangleCount).toBe(1);
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { ...problemIdentity, generatorVersion: "0" },
    });

    test("記録としては読み、結果画面は作り直さないこと", () => {
      const readable = isShikakuPlayRecord(olderRecord);
      const restored = restoreShikakuRecordedResult(olderRecord);

      expect(readable).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("shikakuPlayRecordDefinition", () => {
  const cases = [
    ["play-score", 66],
    ["time-delta-ms", 50_000],
    ["misplaced-rectangle-count", 1],
  ] as const;

  test.each(cases)("%s の自己ベストの値を返すこと", (metricId, expected) => {
    const value = getPlayRecordMetricValue(
      record,
      shikakuPlayRecordDefinition,
      metricId,
    );

    expect(value).toBe(expected);
  });
});

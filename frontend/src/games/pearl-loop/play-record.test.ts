import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  createPearlLoopPlayRecord,
  isPearlLoopPlayRecord,
  pearlLoopPlayRecordDefinition,
  restorePearlLoopRecordedResult,
} from "@/games/pearl-loop/play-record";
import {
  PEARL_LOOP_GENERATOR_VERSION,
  type PearlLoopProblemIdentity,
} from "@/games/pearl-loop/problem/problem";

const problemIdentity: PearlLoopProblemIdentity = {
  generatorVersion: PEARL_LOOP_GENERATOR_VERSION,
  seed: "10000088",
  conditions: { columns: 6, rows: 6 },
};

// 基準時間は 5 + 28×1 + 10×2 + 10×1 + 2×3 = 69秒。
const workload = {
  threadCount: 28,
  pearlCount: 10,
  roundCount: 10,
  stallCount: 2,
  lookaheadCount: 0,
};

// 基準時間の2倍で、50点になる。
const performance = { elapsedMs: 138_000, restartCount: 0, undoCount: 1 };

const record = createPearlLoopPlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 139_000,
  result: performance,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createPearlLoopPlayRecord", () => {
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

describe("isPearlLoopPlayRecord", () => {
  test.each([
    ["作った記録", record, true],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    [
      "負の待ったの回数",
      withPayload({ performance: { ...performance, undoCount: -1 } }),
      false,
    ],
    [
      "輪にならない作業量",
      withPayload({ workload: { ...workload, threadCount: 0 } }),
      false,
    ],
    [
      "読みの量の無い作業量",
      withPayload({ workload: { threadCount: 28, pearlCount: 10 } }),
      false,
    ],
    ["知らない記録の版", { ...record, payloadVersion: 2 }, false],
    ["別のゲーム", { ...record, gameId: "takuzu" }, false],
  ])("%s を判定すること", (_, value, expected) => {
    const result = isPearlLoopPlayRecord(value);

    expect(result).toBe(expected);
  });
});

describe("restorePearlLoopRecordedResult", () => {
  test("今の版の記録から結果画面の値を作り直すこと", () => {
    const restored = restorePearlLoopRecordedResult(record);

    expect(restored?.result.score.total).toBe(50);
    expect(restored?.result.undoCount).toBe(1);
    expect(restored?.result.workload).toEqual(workload);
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { ...problemIdentity, generatorVersion: "0" },
    });

    test("記録としては読み、結果画面は作り直さないこと", () => {
      const readable = isPearlLoopPlayRecord(olderRecord);
      const restored = restorePearlLoopRecordedResult(olderRecord);

      expect(readable).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("pearlLoopPlayRecordDefinition", () => {
  test.each([
    ["play-score", 50],
    ["time-delta-ms", 69_000],
  ] as const)("%s の自己ベストの値を返すこと", (metricId, expected) => {
    const value = getPlayRecordMetricValue(
      record,
      pearlLoopPlayRecordDefinition,
      metricId,
    );

    expect(value).toBe(expected);
  });
});

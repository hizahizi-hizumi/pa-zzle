import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  createPipePuzzlePlayRecord,
  isPipePuzzlePlayRecord,
  pipePuzzlePlayRecordDefinition,
  restorePipePuzzleRecordedResult,
} from "@/games/pipe-puzzle/play-record";
import {
  PIPE_PUZZLE_GENERATOR_VERSION,
  type PipePuzzleProblemIdentity,
} from "@/games/pipe-puzzle/problem/problem";

const problemIdentity: PipePuzzleProblemIdentity = {
  generatorVersion: PIPE_PUZZLE_GENERATOR_VERSION,
  seed: "127",
  conditions: { difficulty: "3", columns: 7, rows: 9 },
};

// 基準時間は 10 + 50×1.2 + 5×4 = 90秒。
const workload = { requiredTurnCount: 50, trialPipeCount: 5 };

const performance = { elapsedMs: 180_000, turnCount: 62, restartCount: 1 };

const record = createPipePuzzlePlayRecord({
  difficulty: "3",
  problemIdentity,
  startedAt: 1_000,
  completedAt: 181_000,
  result: { ...performance, workload },
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createPipePuzzlePlayRecord", () => {
  test("評価値を保存せず、完了プレイと遊んだ問題の事実だけを保存用記録へ写すこと", () => {
    const { id, payloadVersion, payload } = record;

    expect(id).toBe("pipe-puzzle:1000:181000:127");
    expect(payloadVersion).toBe(1);
    expect(payload).toEqual({
      difficulty: "3",
      problemIdentity,
      workload,
      performance,
    });
  });
});

describe("isPipePuzzlePlayRecord", () => {
  test.each([
    ["作った記録", record, true],
    ["別のゲーム", { ...record, gameId: "line-connect" }, false],
    ["未知の payload 版", { ...record, payloadVersion: 2 }, false],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    ["問題の identity の欠落", withPayload({ problemIdentity: null }), false],
    ["問題の量の欠落", withPayload({ workload: null }), false],
    [
      "1回も回していない記録",
      withPayload({ performance: { ...performance, turnCount: 0 } }),
      false,
    ],
    [
      "必要な回数ちょうどで解いた記録",
      withPayload({ performance: { ...performance, turnCount: 50 } }),
      true,
    ],
    [
      "必要な回数より少なく回して解いた記録",
      withPayload({ performance: { ...performance, turnCount: 49 } }),
      false,
    ],
  ])("%s を判定すること", (_, value, expected) => {
    const recognized = isPipePuzzlePlayRecord(value);

    expect(recognized).toBe(expected);
  });
});

describe("restorePipePuzzleRecordedResult", () => {
  test("今の版の記録から、結果を作り直すこと", () => {
    const restored = restorePipePuzzleRecordedResult(record);

    expect(restored).toMatchObject({
      difficulty: "3",
      problemIdentity,
      result: {
        ...performance,
        workload,
        timeDeltaMs: 90_000,
        score: { total: 50 },
      },
    });
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: {
        generatorVersion: "0",
        seed: "older-generator-seed",
        conditions: {},
      },
    });

    test("自己ベストの値は残し、結果画面は作り直さないこと", () => {
      const score = getPlayRecordMetricValue(
        olderRecord,
        pipePuzzlePlayRecordDefinition,
        "play-score",
      );
      const restored = restorePipePuzzleRecordedResult(olderRecord);

      expect(score).toBe(50);
      expect(restored).toBeNull();
    });
  });
});

describe("pipePuzzlePlayRecordDefinition", () => {
  test.each([
    ["play-score", 50],
    ["time-delta-ms", 90_000],
  ] as const)("%s の自己ベストの値を返すこと", (metricId, expected) => {
    const value = getPlayRecordMetricValue(
      record,
      pipePuzzlePlayRecordDefinition,
      metricId,
    );

    expect(value).toBe(expected);
  });

  test("難易度を自己ベストの比較単位にし、ミスも手数もクリアの成績に入れないこと", () => {
    const comparisonKey =
      pipePuzzlePlayRecordDefinition.getComparisonKey(record);
    const clearPerformance =
      pipePuzzlePlayRecordDefinition.getClearPerformance(record);

    expect(comparisonKey).toBe("3");
    expect(clearPerformance).toEqual({ elapsedMs: 180_000 });
  });
});

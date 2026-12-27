import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  createLoopPuzzlePlayRecord,
  isLoopPuzzlePlayRecord,
  loopPuzzlePlayRecordDefinition,
  restoreLoopPuzzleRecordedResult,
} from "@/games/loop-puzzle/play-record";
import {
  LOOP_PUZZLE_GENERATOR_VERSION,
  type LoopPuzzleProblemIdentity,
} from "@/games/loop-puzzle/problem/problem";

const problemIdentity: LoopPuzzleProblemIdentity = {
  generatorVersion: LOOP_PUZZLE_GENERATOR_VERSION,
  seed: "1000000",
  conditions: {
    columns: 5,
    rows: 6,
    enclosedRatio: 0.45,
    clueRemovalCheck: "clue-and-dot",
    clueRatio: 0.45,
  },
};

// 基準時間は 20 + 30×1.5 + 1×6 = 71秒で、読みの割合から 3.3倍で0点になる。
const workload = { lineCount: 30, basicStallCount: 1, lookaheadStallCount: 0 };

// 基準時間の2倍で、57点になる。
const performance = {
  elapsedMs: 142_000,
  restartCount: 0,
  undoCount: 1,
  inputCount: 14,
};

const record = createLoopPuzzlePlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 143_000,
  result: performance,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createLoopPuzzlePlayRecord", () => {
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

describe("isLoopPuzzlePlayRecord", () => {
  test.each([
    ["作った記録", record, true],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    [
      "操作より多く待ったを使った記録",
      withPayload({ performance: { ...performance, undoCount: 15 } }),
      false,
    ],
    [
      "線の無い作業量",
      withPayload({ workload: { ...workload, lineCount: 0 } }),
      false,
    ],
    ["別のゲーム", { ...record, gameId: "takuzu" }, false],
  ])("%s を判定すること", (_, value, expected) => {
    const result = isLoopPuzzlePlayRecord(value);

    expect(result).toBe(expected);
  });
});

describe("restoreLoopPuzzleRecordedResult", () => {
  test("今の版の記録から結果画面の値を作り直すこと", () => {
    const restored = restoreLoopPuzzleRecordedResult(record);

    expect(restored?.result.score.total).toBe(57);
    expect(restored?.result.undoCount).toBe(1);
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { ...problemIdentity, generatorVersion: "0" },
    });

    test("記録としては読み、結果画面は作り直さないこと", () => {
      const readable = isLoopPuzzlePlayRecord(olderRecord);
      const restored = restoreLoopPuzzleRecordedResult(olderRecord);

      expect(readable).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("loopPuzzlePlayRecordDefinition", () => {
  test.each([
    ["play-score", 57],
    ["time-delta-ms", 71_000],
  ] as const)("%s の自己ベストの値を返すこと", (metricId, expected) => {
    const value = getPlayRecordMetricValue(
      record,
      loopPuzzlePlayRecordDefinition,
      metricId,
    );

    expect(value).toBe(expected);
  });
});

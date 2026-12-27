import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import { createPackingPuzzleResult } from "@/games/packing-puzzle/play/use-packing-puzzle-play";
import {
  createPackingPuzzlePlayRecord,
  isPackingPuzzlePlayRecord,
  packingPuzzlePlayRecordDefinition,
  restorePackingPuzzleRecordedResult,
} from "@/games/packing-puzzle/play-record";
import {
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import { measurePackingPuzzleHandlingWorkload } from "@/games/packing-puzzle/problem/workload";

const problemIdentity: PackingPuzzleProblemIdentity = {
  generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
  seed: "AAAB#/AABBB/DD##C/DDCCC",
  conditions: { initialRotations: [3, 2, 1, 0] },
};
const workload = {
  ...measurePackingPuzzleHandlingWorkload(problemIdentity),
  lookaheadStepCount: 1,
  imaginedPlacementCount: 6,
};
const performance = {
  elapsedMs: 106_300,
  placeCount: 6,
  returnCount: 2,
  restartCount: 1,
};
const expectedScore = 50;
const expectedTimeDeltaMs = 53_000;

const record = createPackingPuzzlePlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 107_000,
  result: createPackingPuzzleResult(performance, workload),
});

const olderProblemIdentity = {
  generatorVersion: "0",
  seed: "packing-puzzle-older",
  conditions: {},
};

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createPackingPuzzlePlayRecord", () => {
  test("評価を除き、完了プレイと遊んだ問題の事実だけを保存用記録へ写すこと", () => {
    const { id, gameId, payloadVersion, payload } = record;

    expect({ id, gameId, payloadVersion }).toEqual({
      id: "packing-puzzle:1000:107000:AAAB#/AABBB/DD##C/DDCCC",
      gameId: "packing-puzzle",
      payloadVersion: 1,
    });
    expect(payload).toEqual({
      difficulty: "1",
      problemIdentity,
      workload,
      performance,
    });
  });
});

describe("isPackingPuzzlePlayRecord", () => {
  const cases = [
    ["作成した記録", record, true],
    [
      "生成器の版が今と違う記録",
      withPayload({ problemIdentity: olderProblemIdentity }),
      true,
    ],
    [
      "置いた回数と戻した回数が同じ記録",
      withPayload({ performance: { ...performance, returnCount: 6 } }),
      true,
    ],
    ["別のゲームの記録", { ...record, gameId: "bridges" }, false],
    ["未知の payload の版", { ...record, payloadVersion: 2 }, false],
    ["未知の難易度", withPayload({ difficulty: "6" }), false],
    [
      "問題として成り立たない identity",
      withPayload({ problemIdentity: { ...problemIdentity, seed: "AAA" } }),
      false,
    ],
    ["問題の量が無い記録", withPayload({ workload: undefined }), false],
    [
      "問題と合わない量の記録",
      withPayload({ workload: { ...workload, pieceCount: 9 } }),
      false,
    ],
    [
      "負の経過時間",
      withPayload({ performance: { ...performance, elapsedMs: -1 } }),
      false,
    ],
    [
      "置いた回数より多い戻した回数",
      withPayload({ performance: { ...performance, returnCount: 7 } }),
      false,
    ],
  ] as const;

  test.each(cases)("%sを読み込めるか判定すること", (_, value, expected) => {
    const accepted = isPackingPuzzlePlayRecord(value);

    expect(accepted).toBe(expected);
  });
});

describe("packingPuzzlePlayRecordDefinition", () => {
  const metricIds = ["play-score", "time-delta-ms"];
  const brokenRecord = withPayload({ workload: undefined });
  const cases = [
    ["記録", record, [expectedScore, expectedTimeDeltaMs]],
    ["読み込めない記録", brokenRecord, [null, null]],
  ] as const;

  test.each(cases)(
    "%sから自己ベストの各指標の値を求めること",
    (_, value, expected) => {
      const values = metricIds.map((metricId) =>
        getPlayRecordMetricValue(
          value,
          packingPuzzlePlayRecordDefinition,
          metricId,
        ),
      );

      expect(values).toEqual(expected);
    },
  );

  test("難易度を自己ベストの比較単位として扱うこと", () => {
    const comparisonKey =
      packingPuzzlePlayRecordDefinition.getComparisonKey(record);

    expect(comparisonKey).toBe("1");
  });
});

describe("restorePackingPuzzleRecordedResult", () => {
  test("記録の成績と問題の量から結果を作り直すこと", () => {
    const recorded = restorePackingPuzzleRecordedResult(record);

    expect(recorded).toEqual({
      difficulty: "1",
      problemIdentity,
      result: {
        ...performance,
        workload,
        speedRule: { fullScoreMs: 53_000, zeroScoreMs: 159_000 },
        timeDeltaMs: expectedTimeDeltaMs,
        score: { total: expectedScore, breakdown: { speed: expectedScore } },
      },
    });
  });

  test("生成器の版が今と違う記録からは、結果を作らないこと", () => {
    const recorded = restorePackingPuzzleRecordedResult(
      withPayload({ problemIdentity: olderProblemIdentity }),
    );

    expect(recorded).toBeNull();
  });
});

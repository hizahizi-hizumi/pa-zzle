import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import { createTangramResult } from "@/games/tangram/play/use-tangram-play";
import {
  createTangramPlayRecord,
  isTangramPlayRecord,
  restoreTangramRecordedResult,
  tangramPlayRecordDefinition,
} from "@/games/tangram/play-record";
import {
  TANGRAM_GENERATOR_VERSION,
  type TangramProblemIdentity,
} from "@/games/tangram/problem/problem";

const problemIdentity: TangramProblemIdentity = {
  generatorVersion: TANGRAM_GENERATOR_VERSION,
  seed: "0,0 4,0 4,4 0,4",
  conditions: { initialOrientations: "0 6 3 2f 0 4 1" },
};
const workload = { expectedMisplacementCount: 20 };
const performance = {
  elapsedMs: 360_300,
  placeCount: 6,
  returnCount: 2,
  restartCount: 1,
};
const expectedScore = 50;
const expectedTimeDeltaMs = 180_000;

const record = createTangramPlayRecord({
  difficulty: "1",
  problemIdentity,
  startedAt: 1_000,
  completedAt: 361_300,
  result: createTangramResult(performance, workload),
});

const olderProblemIdentity = {
  generatorVersion: "0",
  seed: "tangram-older",
  conditions: {},
};

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createTangramPlayRecord", () => {
  test("評価を除き、完了プレイと遊んだ問題の事実だけを保存用記録へ写すこと", () => {
    const { id, gameId, payloadVersion, payload } = record;

    expect({ id, gameId, payloadVersion }).toEqual({
      id: "tangram:1000:361300:0,0 4,0 4,4 0,4",
      gameId: "tangram",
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

describe("isTangramPlayRecord", () => {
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
      withPayload({ problemIdentity: { ...problemIdentity, seed: "0,0" } }),
      false,
    ],
    ["問題の量が無い記録", withPayload({ workload: undefined }), false],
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
    const accepted = isTangramPlayRecord(value);

    expect(accepted).toBe(expected);
  });
});

describe("tangramPlayRecordDefinition", () => {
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
        getPlayRecordMetricValue(value, tangramPlayRecordDefinition, metricId),
      );

      expect(values).toEqual(expected);
    },
  );

  test("難易度を自己ベストの比較単位として扱うこと", () => {
    const comparisonKey = tangramPlayRecordDefinition.getComparisonKey(record);

    expect(comparisonKey).toBe("1");
  });
});

describe("restoreTangramRecordedResult", () => {
  test("記録の成績と問題の量から結果を作り直すこと", () => {
    const recorded = restoreTangramRecordedResult(record);

    expect(recorded).toEqual({
      difficulty: "1",
      problemIdentity,
      result: {
        ...performance,
        workload,
        speedRule: { fullScoreMs: 180_000, zeroScoreMs: 540_000 },
        timeDeltaMs: expectedTimeDeltaMs,
        score: { total: expectedScore, breakdown: { speed: expectedScore } },
      },
    });
  });

  test("生成器の版が今と違う記録からは、結果を作らないこと", () => {
    const recorded = restoreTangramRecordedResult(
      withPayload({ problemIdentity: olderProblemIdentity }),
    );

    expect(recorded).toBeNull();
  });
});

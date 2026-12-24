import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  createTentsPlayRecord,
  getTentsPlayRecordScore,
  getTentsPlayRecordTimeDelta,
  isTentsPlayRecord,
  restoreTentsRecordedResult,
  tentsPlayRecordDefinition,
} from "@/games/tents/play-record";
import {
  TENTS_GENERATOR_VERSION,
  type TentsProblemIdentity,
} from "@/games/tents/problem/problem";

const problemIdentity: TentsProblemIdentity = {
  generatorVersion: TENTS_GENERATOR_VERSION,
  seed: "10000019",
  conditions: { size: 7, treeCount: 9, treePlacement: "random" },
};

const workload = {
  treeCount: 9,
  basicRoundCount: 5,
  stallCount: 1,
  combiningStallCount: 0,
};

const performance = {
  elapsedMs: 90_000,
  removedTentCount: 2,
  alreadyPitchedRemovedTentCount: 1,
  restartCount: 0,
  undoCount: 1,
  inputCount: 14,
};

const record = createTentsPlayRecord({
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

describe("createTentsPlayRecord", () => {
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

describe("getTentsPlayRecordScore", () => {
  test("保存した事実から今のプレイ評価を導くこと", () => {
    const score = getTentsPlayRecordScore(record);

    // 基準時間 10 + 9×5 + 5×3 + 1×15 = 85秒。正確さ 60 − 5 − 1 = 54、速さ 40 × (1 − 5/85) = 38。待ったは減点しない。
    expect(score).toBe(92);
  });
});

describe("getTentsPlayRecordTimeDelta", () => {
  test("基準時間との差を返すこと", () => {
    const delta = getTentsPlayRecordTimeDelta(record);

    expect(delta).toBe(5_000);
  });
});

describe("isTentsPlayRecord", () => {
  const cases = [
    ["作った記録", record, true],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    [
      "押した回数より多くテントを外した",
      withPayload({ performance: { ...performance, removedTentCount: 15 } }),
      false,
    ],
    [
      "外したテントが全部、考え違いと数えた時に張ってあったテント",
      withPayload({
        performance: { ...performance, alreadyPitchedRemovedTentCount: 2 },
      }),
      false,
    ],
    [
      "木の無い作業量",
      withPayload({ workload: { ...workload, treeCount: 0 } }),
      false,
    ],
    ["別のゲーム", { ...record, gameId: "takuzu" }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isTentsPlayRecord(value);

    expect(result).toBe(expected);
  });
});

describe("restoreTentsRecordedResult", () => {
  test("今の版の記録から結果画面の値を作り直すこと", () => {
    const restored = restoreTentsRecordedResult(record);

    expect(restored?.result.score.total).toBe(92);
    expect(restored?.result.removedTentCount).toBe(2);
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { ...problemIdentity, generatorVersion: "0" },
    });

    test("記録としては読み、結果画面は作り直さないこと", () => {
      const restored = restoreTentsRecordedResult(olderRecord);

      expect(isTentsPlayRecord(olderRecord)).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("tentsPlayRecordDefinition", () => {
  test("難易度を自己ベストの比較単位として扱うこと", () => {
    const comparisonKey = tentsPlayRecordDefinition.getComparisonKey(record);

    expect(comparisonKey).toBe("1");
  });

  test("自己ベストを評価点は高いほど、基準時間との差と外したテントは小さいほど良いとして比べること", () => {
    const directions = tentsPlayRecordDefinition.personalBestMetrics.map(
      ({ id, direction }) => [id, direction],
    );

    expect(directions).toEqual([
      ["play-score", "higher"],
      ["time-delta-ms", "lower"],
      ["removed-tent-count", "lower"],
    ]);
  });

  const cases = [
    ["play-score", 92],
    ["time-delta-ms", 5_000],
    ["removed-tent-count", 2],
  ] as const;

  test.each(cases)("%s の自己ベストの値を返すこと", (metricId, expected) => {
    const value = getPlayRecordMetricValue(
      record,
      tentsPlayRecordDefinition,
      metricId,
    );

    expect(value).toBe(expected);
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const pastRecord = withPayload({
      problemIdentity: {
        generatorVersion: "0",
        seed: "tents-old",
        conditions: { size: 7 },
      },
    });

    test.each(cases)(
      "記録に残した作業の量で評価し、%s を自己ベストの比較に含めること",
      (metricId, expected) => {
        const value = getPlayRecordMetricValue(
          pastRecord,
          tentsPlayRecordDefinition,
          metricId,
        );

        expect(value).toBe(expected);
      },
    );
  });
});

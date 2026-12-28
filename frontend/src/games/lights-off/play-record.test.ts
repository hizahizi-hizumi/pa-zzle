import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  _private,
  createLightsOffPlayRecord,
  isLightsOffPlayRecord,
  lightsOffPlayRecordDefinition,
  restoreLightsOffRecordedResult,
} from "@/games/lights-off/play-record";
import type { LightsOffProblemIdentity } from "@/games/lights-off/problem/problem";

const { getLightsOffPlayRecordScore, getLightsOffPlayRecordTimeDelta } =
  _private;

const performance = {
  elapsedMs: 80_000,
  moveCount: 9,
};
const workload = { minimumPressCount: 6, imaginedPressCount: 8 };

const problemIdentity: LightsOffProblemIdentity = {
  generatorVersion: "1",
  seed: "----#-/--.#--/--##-#/-#----/-.----/------",
  conditions: { size: 6, holeCount: 2, pressCount: 6 },
};

const record = createLightsOffPlayRecord({
  difficulty: "4",
  problemIdentity,
  startedAt: 1_000,
  completedAt: 81_000,
  result: { ...performance, workload },
});

function withPerformance(
  change: Partial<Record<keyof typeof performance, unknown>>,
): PlayRecord {
  return {
    ...record,
    payload: { ...record.payload, performance: { ...performance, ...change } },
  };
}

test("評価値を保存せず、評価元の事実だけを保存用記録へ写すこと", () => {
  const { id, payloadVersion, payload } = record;

  expect(id).toBe(
    "lights-off:1000:81000:----#-/--.#--/--##-#/-#----/-.----/------",
  );
  expect(payloadVersion).toBe(1);
  expect(payload).toEqual({
    difficulty: "4",
    problemIdentity: record.payload.problemIdentity,
    workload,
    performance,
  });
});

test("保存した事実から、今の評価と比較指標を導くこと", () => {
  const score = getLightsOffPlayRecordScore(record);
  const timeDelta = getLightsOffPlayRecordTimeDelta(record);
  const moveDelta = lightsOffPlayRecordDefinition.personalBestMetrics
    .find(({ id }) => id === "move-delta")
    ?.getValue(record);

  expect(score).toBe(88);
  expect(timeDelta).toBe(10_000);
  expect(moveDelta).toBe(3);
});

test("難易度を自己ベストの比較単位にし、最少の数と比べる手数をクリアの成績に入れること", () => {
  const comparisonKey = lightsOffPlayRecordDefinition.getComparisonKey(record);
  const clearPerformance =
    lightsOffPlayRecordDefinition.getClearPerformance(record);

  expect(comparisonKey).toBe("4");
  expect(clearPerformance).toEqual({
    elapsedMs: 80_000,
    moves: { completionMoveCount: 9, optimalMoveCount: 6 },
  });
});

describe("isLightsOffPlayRecord", () => {
  test("保存用記録を消灯パズルの記録として認めること", () => {
    const recognized = isLightsOffPlayRecord(record);

    expect(recognized).toBe(true);
  });

  const invalidRecords: [string, PlayRecord][] = [
    ["別のゲーム", { ...record, gameId: "light-up" }],
    ["未知の payload 版", { ...record, payloadVersion: 2 }],
    [
      "未知の難易度",
      { ...record, payload: { ...record.payload, difficulty: "6" } },
    ],
    [
      "問題の identity の欠落",
      { ...record, payload: { ...record.payload, problemIdentity: null } },
    ],
    ["最少の数より少ない手数", withPerformance({ moveCount: 5 })],
    [
      "問題の量の欠落",
      { ...record, payload: { ...record.payload, workload: null } },
    ],
  ];

  test.each(invalidRecords)(
    "不正な記録を認めないこと: %s",
    (_name, invalid) => {
      const recognized = isLightsOffPlayRecord(invalid);
      const score = getLightsOffPlayRecordScore(invalid);

      expect(recognized).toBe(false);
      expect(score).toBeNull();
    },
  );
});

describe("restoreLightsOffRecordedResult", () => {
  test("今の版の記録から、結果を作り直すこと", () => {
    const recorded = restoreLightsOffRecordedResult(record);

    expect(recorded).toMatchObject({
      difficulty: "4",
      problemIdentity: record.payload.problemIdentity,
      result: {
        ...performance,
        workload,
        moveDelta: 3,
        timeDeltaMs: 10_000,
        score: { total: 88 },
      },
    });
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord: PlayRecord = {
      ...record,
      payload: {
        ...record.payload,
        problemIdentity: {
          generatorVersion: "0",
          seed: "older-generator-seed",
          conditions: {},
        },
      },
    };

    test("記録として読み込んで評価し、結果は作り直さないこと", () => {
      const score = getLightsOffPlayRecordScore(olderRecord);
      const restored = restoreLightsOffRecordedResult(olderRecord);

      expect(score).toBe(88);
      expect(restored).toBeNull();
    });
  });
});

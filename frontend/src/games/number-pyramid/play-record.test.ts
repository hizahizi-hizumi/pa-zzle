import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  _private,
  createNumberPyramidPlayRecord,
  isNumberPyramidPlayRecord,
  numberPyramidPlayRecordDefinition,
  restoreNumberPyramidRecordedResult,
} from "@/games/number-pyramid/play-record";
import type { NumberPyramidProblemIdentity } from "@/games/number-pyramid/problem/problem";

const { getNumberPyramidPlayRecordScore, getNumberPyramidPlayRecordTimeDelta } =
  _private;

const performance = {
  elapsedMs: 200_000,
  correctionCount: 2,
  undoCount: 4,
  restartCount: 1,
};
const workload = {
  readingCount: 1,
  triedCount: 10,
  sumCount: 3,
  enteredCellCount: 4,
  keyPressCount: 30,
};

const problemIdentity: NumberPyramidProblemIdentity = {
  generatorVersion: "1",
  seed: "6513:0,2,7,9",
  conditions: { baseSize: 4, clueCount: 4 },
};

const record = createNumberPyramidPlayRecord({
  difficulty: "4",
  problemIdentity,
  startedAt: 1_000,
  completedAt: 201_000,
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

  expect(id).toBe("number-pyramid:1000:201000:6513:0,2,7,9");
  expect(payloadVersion).toBe(1);
  expect(payload).toEqual({
    difficulty: "4",
    problemIdentity,
    workload,
    performance,
  });
});

test("保存した事実から、今の評価と比較指標を導くこと", () => {
  const score = getNumberPyramidPlayRecordScore(record);
  const timeDelta = getNumberPyramidPlayRecordTimeDelta(record);
  const correctionCount = numberPyramidPlayRecordDefinition.personalBestMetrics
    .find(({ id }) => id === "correction-count")
    ?.getValue(record);

  expect(score).toBe(55);
  expect(timeDelta).toBe(100_000);
  expect(correctionCount).toBe(2);
});

test("難易度を自己ベストの比較単位にすること", () => {
  const comparisonKey =
    numberPyramidPlayRecordDefinition.getComparisonKey(record);

  expect(comparisonKey).toBe("4");
});

describe("isNumberPyramidPlayRecord", () => {
  test("保存用記録を数字ピラミッドの記録として認めること", () => {
    const recognized = isNumberPyramidPlayRecord(record);

    expect(recognized).toBe(true);
  });

  const invalidRecords: [string, PlayRecord][] = [
    ["別のゲーム", { ...record, gameId: "magic-square" }],
    ["未知の payload 版", { ...record, payloadVersion: 2 }],
    [
      "未知の難易度",
      { ...record, payload: { ...record.payload, difficulty: "6" } },
    ],
    [
      "問題の identity の欠落",
      { ...record, payload: { ...record.payload, problemIdentity: null } },
    ],
    ["負の入れ直しの回数", withPerformance({ correctionCount: -1 })],
    [
      "問題の量の欠落",
      { ...record, payload: { ...record.payload, workload: null } },
    ],
  ];

  test.each([
    "readingCount",
    "triedCount",
    "sumCount",
    "enteredCellCount",
    "keyPressCount",
  ])("評価の計算に使う %s の欠けた記録を認めないこと", (fact) => {
    const recognized = isNumberPyramidPlayRecord({
      ...record,
      payload: { ...record.payload, workload: { ...workload, [fact]: null } },
    });

    expect(recognized).toBe(false);
  });

  test.each(invalidRecords)(
    "不正な記録を認めないこと: %s",
    (_name, invalid) => {
      const recognized = isNumberPyramidPlayRecord(invalid);
      const score = getNumberPyramidPlayRecordScore(invalid);

      expect(recognized).toBe(false);
      expect(score).toBeNull();
    },
  );
});

describe("restoreNumberPyramidRecordedResult", () => {
  test("今の版の記録から、結果を作り直すこと", () => {
    const recorded = restoreNumberPyramidRecordedResult(record);

    expect(recorded).toMatchObject({
      difficulty: "4",
      problemIdentity,
      result: {
        ...performance,
        workload,
        timeDeltaMs: 100_000,
        score: { total: 55 },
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
      const score = getNumberPyramidPlayRecordScore(olderRecord);
      const restored = restoreNumberPyramidRecordedResult(olderRecord);

      expect(score).toBe(55);
      expect(restored).toBeNull();
    });
  });
});

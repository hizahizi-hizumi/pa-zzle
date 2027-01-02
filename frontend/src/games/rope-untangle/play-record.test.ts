import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  _private,
  createRopeUntanglePlayRecord,
  isRopeUntanglePlayRecord,
  restoreRopeUntangleRecordedResult,
  ropeUntanglePlayRecordDefinition,
} from "@/games/rope-untangle/play-record";
import type { RopeUntangleProblemIdentity } from "@/games/rope-untangle/problem/problem";

const { getRopeUntanglePlayRecordScore, getRopeUntanglePlayRecordTimeDelta } =
  _private;

const performance = {
  elapsedMs: 104_000,
  moveCount: 9,
  completionMoveCount: 7,
  undoCount: 2,
  restartCount: 0,
};
const workload = {
  minimumMoveCount: 6,
  lookaheadMoveCount: 3,
  setAsideMoveCount: 2,
};

const problemIdentity: RopeUntangleProblemIdentity = {
  generatorVersion: "1",
  seed: "13:1c-24-03-6b-59-8a:ab",
  conditions: { holeCount: 13, ropeCount: 6, pinnedEndCount: 2 },
};

const record = createRopeUntanglePlayRecord({
  difficulty: "4",
  problemIdentity,
  startedAt: 1_000,
  completedAt: 105_000,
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

  expect(id).toBe("rope-untangle:1000:105000:13:1c-24-03-6b-59-8a:ab");
  expect(payloadVersion).toBe(1);
  expect(payload).toEqual({
    difficulty: "4",
    problemIdentity: record.payload.problemIdentity,
    workload,
    performance,
  });
});

test("保存した事実から、今の評価と比較指標を導くこと", () => {
  const score = getRopeUntanglePlayRecordScore(record);
  const timeDelta = getRopeUntanglePlayRecordTimeDelta(record);
  const moveDelta = ropeUntanglePlayRecordDefinition.personalBestMetrics
    .find(({ id }) => id === "move-delta")
    ?.getValue(record);

  expect(score).toBe(81);
  expect(timeDelta).toBe(10_000);
  expect(moveDelta).toBe(3);
});

test("難易度を自己ベストの比較単位にし、最短と比べる完成までの手数をクリアの成績に入れること", () => {
  const comparisonKey =
    ropeUntanglePlayRecordDefinition.getComparisonKey(record);
  const clearPerformance =
    ropeUntanglePlayRecordDefinition.getClearPerformance(record);

  expect(comparisonKey).toBe("4");
  expect(clearPerformance).toEqual({
    elapsedMs: 104_000,
    moves: { completionMoveCount: 7, optimalMoveCount: 6 },
  });
});

describe("isRopeUntanglePlayRecord", () => {
  test("保存用記録をロープほどきの記録として認めること", () => {
    const recognized = isRopeUntanglePlayRecord(record);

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
    [
      "最短より少ない完成までの手数",
      withPerformance({ completionMoveCount: 5 }),
    ],
    ["完成までの手数より少ない手数", withPerformance({ moveCount: 6 })],
    ["待ったの回数の欠落", withPerformance({ undoCount: undefined })],
    [
      "問題の量の欠落",
      { ...record, payload: { ...record.payload, workload: null } },
    ],
    [
      "先読みの手数の欠落",
      {
        ...record,
        payload: {
          ...record.payload,
          workload: { ...workload, lookaheadMoveCount: undefined },
        },
      },
    ],
  ];

  test.each(invalidRecords)(
    "不正な記録を認めないこと: %s",
    (_name, invalid) => {
      const recognized = isRopeUntanglePlayRecord(invalid);
      const score = getRopeUntanglePlayRecordScore(invalid);

      expect(recognized).toBe(false);
      expect(score).toBeNull();
    },
  );
});

describe("restoreRopeUntangleRecordedResult", () => {
  test("今の版の記録から、結果を作り直すこと", () => {
    const recorded = restoreRopeUntangleRecordedResult(record);

    expect(recorded).toMatchObject({
      difficulty: "4",
      problemIdentity: record.payload.problemIdentity,
      result: {
        ...performance,
        workload,
        moveDelta: 3,
        timeDeltaMs: 10_000,
        score: { total: 81 },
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
      const score = getRopeUntanglePlayRecordScore(olderRecord);
      const restored = restoreRopeUntangleRecordedResult(olderRecord);

      expect(score).toBe(81);
      expect(restored).toBeNull();
    });
  });
});

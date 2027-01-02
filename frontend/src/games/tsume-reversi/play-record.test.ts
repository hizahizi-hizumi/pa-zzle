import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  _private,
  createTsumeReversiPlayRecord,
  isTsumeReversiPlayRecord,
  restoreTsumeReversiRecordedResult,
  tsumeReversiPlayRecordDefinition,
} from "@/games/tsume-reversi/play-record";
import type { TsumeReversiProblemIdentity } from "@/games/tsume-reversi/problem/problem";

const { getTsumeReversiPlayRecordScore, getTsumeReversiPlayRecordTimeDelta } =
  _private;

const performance = {
  elapsedMs: 174_000,
  wrongMoveCount: 1,
  undoCount: 2,
  restartCount: 1,
};
/** 基準時間は 10 + 5×3 + 1×2 + √25×12 = 87秒。 */
const workload = { blackTurnCount: 5, whiteReplyCount: 1, readMoveCount: 25 };

const problemIdentity: TsumeReversiProblemIdentity = {
  generatorVersion: "1",
  seed: "BW.B../BBWW../BBWW.W/BBBBW./BBBBW./BBBBB.",
  conditions: { emptyCount: 9 },
};

const record = createTsumeReversiPlayRecord({
  difficulty: "3",
  problemIdentity,
  startedAt: 1_000,
  completedAt: 175_000,
  result: { ...performance, workload },
});

test("評価値を保存せず、評価元の事実だけを保存用記録へ写すこと", () => {
  const { id, payloadVersion, payload } = record;

  expect(id).toBe(
    "tsume-reversi:1000:175000:BW.B../BBWW../BBWW.W/BBBBW./BBBBW./BBBBB.",
  );
  expect(payloadVersion).toBe(1);
  expect(payload).toEqual({
    difficulty: "3",
    problemIdentity,
    workload,
    performance,
  });
});

test("保存した事実から、今の評価と比較指標を導くこと", () => {
  const score = getTsumeReversiPlayRecordScore(record);
  const timeDelta = getTsumeReversiPlayRecordTimeDelta(record);
  const wrongMoveCount = tsumeReversiPlayRecordDefinition.personalBestMetrics
    .find(({ id }) => id === "wrong-move-count")
    ?.getValue(record);

  expect(score).toBe(65);
  expect(timeDelta).toBe(87_000);
  expect(wrongMoveCount).toBe(1);
});

test("難易度を自己ベストの比較単位にし、はずれの手をクリアの成績のミスに入れること", () => {
  const comparisonKey =
    tsumeReversiPlayRecordDefinition.getComparisonKey(record);
  const clearPerformance =
    tsumeReversiPlayRecordDefinition.getClearPerformance(record);

  expect(comparisonKey).toBe("3");
  expect(clearPerformance).toEqual({ elapsedMs: 174_000, mistakeCount: 1 });
});

describe("isTsumeReversiPlayRecord", () => {
  test("保存用記録を詰めリバーシの記録として認めること", () => {
    const recognized = isTsumeReversiPlayRecord(record);

    expect(recognized).toBe(true);
  });

  const invalidRecords: [string, PlayRecord][] = [
    ["別のゲーム", { ...record, gameId: "tsume-shogi" }],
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
      "負のはずれの手の数",
      {
        ...record,
        payload: {
          ...record.payload,
          performance: { ...performance, wrongMoveCount: -1 },
        },
      },
    ],
    [
      "待ったの回数の欠落",
      {
        ...record,
        payload: {
          ...record.payload,
          performance: { ...performance, undoCount: undefined },
        },
      },
    ],
    [
      "負の、盤面を戻した回数",
      {
        ...record,
        payload: {
          ...record.payload,
          performance: { ...performance, restartCount: -1 },
        },
      },
    ],
    [
      "問題の量の欠落",
      { ...record, payload: { ...record.payload, workload: null } },
    ],
    [
      "頭の中で打ってみる手の数の欠落",
      {
        ...record,
        payload: {
          ...record.payload,
          workload: { blackTurnCount: 5, whiteReplyCount: 1 },
        },
      },
    ],
  ];

  test.each(invalidRecords)(
    "不正な記録を認めないこと: %s",
    (_name, invalid) => {
      const recognized = isTsumeReversiPlayRecord(invalid);
      const score = getTsumeReversiPlayRecordScore(invalid);

      expect(recognized).toBe(false);
      expect(score).toBeNull();
    },
  );
});

describe("restoreTsumeReversiRecordedResult", () => {
  test("今の版の記録から、結果を作り直すこと", () => {
    const recorded = restoreTsumeReversiRecordedResult(record);

    expect(recorded).toMatchObject({
      difficulty: "3",
      problemIdentity,
      result: {
        ...performance,
        workload,
        timeDeltaMs: 87_000,
        score: { total: 65 },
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
      const score = getTsumeReversiPlayRecordScore(olderRecord);
      const restored = restoreTsumeReversiRecordedResult(olderRecord);

      expect(score).toBe(65);
      expect(restored).toBeNull();
    });
  });
});

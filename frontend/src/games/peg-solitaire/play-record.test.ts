import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  _private,
  createPegSolitairePlayRecord,
  isPegSolitairePlayRecord,
  pegSolitairePlayRecordDefinition,
  restorePegSolitaireRecordedResult,
} from "@/games/peg-solitaire/play-record";
import type { PegSolitaireProblemIdentity } from "@/games/peg-solitaire/problem/problem";

const { getPegSolitairePlayRecordScore, getPegSolitairePlayRecordTimeDelta } =
  _private;

const performance = {
  elapsedMs: 110_000,
  undoCount: 2,
  restartCount: 1,
  retractedJumpCount: 5,
};
/** 基準時間は 10秒 + 9手×3秒 + 21×3秒 = 100秒。 */
const workload = { pegCount: 10, readPositionCount: 21 };

const problemIdentity: PegSolitaireProblemIdentity = {
  generatorVersion: "1",
  seed: "  ..#  /  #..  /..#.##./###.#../..#..../  ...  /  ...  ",
  conditions: { pegCount: 10 },
};

const record = createPegSolitairePlayRecord({
  difficulty: "4",
  problemIdentity,
  startedAt: 1_000,
  completedAt: 111_000,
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

  expect(id).toBe(`peg-solitaire:1000:111000:${problemIdentity.seed}`);
  expect(payloadVersion).toBe(1);
  expect(payload).toEqual({
    difficulty: "4",
    problemIdentity,
    workload,
    performance,
  });
});

test("保存した事実から、今の評価と比較指標を導くこと", () => {
  const score = getPegSolitairePlayRecordScore(record);
  const timeDelta = getPegSolitairePlayRecordTimeDelta(record);

  expect(score).toBe(83);
  expect(timeDelta).toBe(10_000);
});

test("難易度を自己ベストの比較単位にし、クリアの成績に手数もミスも入れないこと", () => {
  const comparisonKey =
    pegSolitairePlayRecordDefinition.getComparisonKey(record);
  const clearPerformance =
    pegSolitairePlayRecordDefinition.getClearPerformance(record);

  expect(comparisonKey).toBe("4");
  expect(clearPerformance).toEqual({ elapsedMs: 110_000 });
});

describe("isPegSolitairePlayRecord", () => {
  test("保存用記録をペグソリティアの記録として認めること", () => {
    const recognized = isPegSolitairePlayRecord(record);

    expect(recognized).toBe(true);
  });

  const invalidRecords: [string, PlayRecord][] = [
    ["別のゲーム", { ...record, gameId: "solitaire" }],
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
      "問題の量の欠落",
      { ...record, payload: { ...record.payload, workload: null } },
    ],
    [
      "取り消した操作の回数より少ない、取り消した手",
      withPerformance({ retractedJumpCount: 2 }),
    ],
  ];

  test.each(invalidRecords)(
    "不正な記録を認めないこと: %s",
    (_name, invalid) => {
      const recognized = isPegSolitairePlayRecord(invalid);
      const score = getPegSolitairePlayRecordScore(invalid);

      expect(recognized).toBe(false);
      expect(score).toBeNull();
    },
  );
});

describe("restorePegSolitaireRecordedResult", () => {
  test("今の版の記録から、結果を作り直すこと", () => {
    const recorded = restorePegSolitaireRecordedResult(record);

    expect(recorded).toMatchObject({
      difficulty: "4",
      problemIdentity,
      result: {
        ...performance,
        workload,
        timeDeltaMs: 10_000,
        score: { total: 83 },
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
      const score = getPegSolitairePlayRecordScore(olderRecord);
      const restored = restorePegSolitaireRecordedResult(olderRecord);

      expect(score).toBe(83);
      expect(restored).toBeNull();
    });
  });
});

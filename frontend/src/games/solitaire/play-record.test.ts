import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { createSolitaireResult } from "@/games/solitaire/play/use-solitaire-play";
import {
  _private,
  createSolitairePlayRecord,
  isSolitairePlayRecord,
  restoreSolitaireRecordedResult,
  solitairePlayRecordDefinition,
} from "@/games/solitaire/play-record";
import {
  listSolitairePoolEntries,
  restoreSolitairePoolEntry,
} from "@/games/solitaire/problem/problem-pool";

const { getSolitairePlayRecordScore, getSolitairePlayRecordTimeDelta } =
  _private;

const { identity: problemIdentity } = restoreSolitairePoolEntry(
  listSolitairePoolEntries("2")[0]!,
);
// 問題集の作業の量（組札へ運ぶほかの手20手）とは別の値を記録に持たせ、記録の値で基準時間を求めることを確かめる。
// 組札へ運ぶほかの手が30手の基準時間は 15 + 52 × 2 + 24 × 2 + 30 × 5 = 317秒で、0点の時間はその3倍の951秒。
// 158.5秒超えたので速さは 40 × (1 − 158.5 ÷ 634) = 30点。取り消した手3手で安定性は 60 − 9 = 51点。
const workload = { extraMoveCount: 30 };
const record = createSolitairePlayRecord({
  difficulty: "2",
  problemIdentity,
  startedAt: 1_000,
  completedAt: 476_500,
  result: {
    elapsedMs: 475_500,
    moveCount: 150,
    undoCount: 5,
    restartCount: 1,
    retractedMoveCount: 3,
    workload,
  },
});

function withWorkload(value: unknown): PlayRecord {
  return { ...record, payload: { ...record.payload, workload: value } };
}

function withPerformance(performance: Record<string, unknown>): PlayRecord {
  return {
    ...record,
    payload: {
      ...record.payload,
      performance: { ...record.payload.performance, ...performance },
    },
  };
}

test("評価値を保存せず、評価元の事実と配り方の作業の量だけを保存用記録へ写すこと", () => {
  const { performance } = record.payload;

  expect(record.id).toBe(`solitaire:1000:476500:${problemIdentity.seed}`);
  expect(record.payloadVersion).toBe(1);
  expect(record.payload.workload).toEqual(workload);
  expect(performance).toEqual({
    elapsedMs: 475_500,
    moveCount: 150,
    undoCount: 5,
    restartCount: 1,
    retractedMoveCount: 3,
  });
});

test("保存した事実から現在のプレイ評価と基準時間との差を導出すること", () => {
  const score = getSolitairePlayRecordScore(record);
  const timeDelta = getSolitairePlayRecordTimeDelta(record);

  expect(score).toBe(81);
  expect(timeDelta).toBe(158_500);
});

test("難易度を自己ベストの比較単位として扱うこと", () => {
  const comparisonKey = solitairePlayRecordDefinition.getComparisonKey(record);

  expect(comparisonKey).toBe("2");
});

test("クリアの成績として経過時間を読むこと", () => {
  const performance = solitairePlayRecordDefinition.getClearPerformance(record);

  expect(performance).toEqual({ elapsedMs: 475_500 });
});

describe("isSolitairePlayRecord", () => {
  test("保存用記録をソリティアの記録として認めること", () => {
    const recognized = isSolitairePlayRecord(record);

    expect(recognized).toBe(true);
  });

  const invalidRecords: [string, PlayRecord][] = [
    ["別のゲーム", { ...record, gameId: "water-sort" }],
    ["未知の payload 版", { ...record, payloadVersion: 2 }],
    [
      "未知の難易度",
      { ...record, payload: { ...record.payload, difficulty: "6" } },
    ],
    ["組札へ運ぶ52手に満たない手数", withPerformance({ moveCount: 51 })],
    ["打った手より多い待った", withPerformance({ undoCount: 151 })],
    [
      "打った手より多い取り消した手",
      withPerformance({ retractedMoveCount: 151 }),
    ],
    ["取り消した手の欠落", withPerformance({ retractedMoveCount: undefined })],
    ["負の経過時間", withPerformance({ elapsedMs: -1 })],
    ["作業の量の欠落", withWorkload(undefined)],
    ["負の作業の量", withWorkload({ extraMoveCount: -1 })],
  ];

  test.each(invalidRecords)(
    "不正な記録を認めないこと: %s",
    (_name, invalid) => {
      const recognized = isSolitairePlayRecord(invalid);
      const score = getSolitairePlayRecordScore(invalid);

      expect(recognized).toBe(false);
      expect(score).toBeNull();
    },
  );
});

describe("restoreSolitaireRecordedResult", () => {
  describe("クリアしたときの結果から記録を作った場合", () => {
    const clearedResult = createSolitaireResult(
      {
        elapsedMs: 201_250,
        moveCount: 97,
        undoCount: 4,
        restartCount: 1,
        retractedMoveCount: 9,
      },
      { extraMoveCount: 17 },
    );
    const clearedRecord = createSolitairePlayRecord({
      difficulty: "2",
      problemIdentity,
      startedAt: 1_000,
      completedAt: 202_250,
      result: clearedResult,
    });

    test("記録から作り直した結果が、クリアしたときの結果と同じこと", () => {
      const recorded = restoreSolitaireRecordedResult(clearedRecord);

      expect(recorded?.result).toEqual(clearedResult);
    });

    test("記録から求めた点と基準時間との差が、クリアしたときの結果と同じこと", () => {
      const score = getSolitairePlayRecordScore(clearedRecord);
      const timeDelta = getSolitairePlayRecordTimeDelta(clearedRecord);

      expect(score).toBe(clearedResult.score.total);
      expect(timeDelta).toBe(clearedResult.timeDeltaMs);
    });
  });

  describe("今の版の記録の場合", () => {
    test("記録の成績から結果を作り直すこと", () => {
      const recorded = restoreSolitaireRecordedResult(record);

      expect(recorded).toMatchObject({
        difficulty: "2",
        problemIdentity,
        result: {
          elapsedMs: 475_500,
          moveCount: 150,
          undoCount: 5,
          restartCount: 1,
          retractedMoveCount: 3,
          workload,
          speedRule: { fullScoreMs: 317_000, zeroScoreMs: 951_000 },
          timeDeltaMs: 158_500,
          score: { total: 81, breakdown: { stability: 51, speed: 30 } },
        },
      });
    });
  });

  describe("読み戻した成績に余分な項目がある場合", () => {
    const recordWithExtra = withPerformance({ bonus: 10 });

    test("余分な項目を結果へ持ち込まないこと", () => {
      const recorded = restoreSolitaireRecordedResult(recordWithExtra);

      expect(recorded).not.toBeNull();
      expect(Object.hasOwn(recorded!.result, "bonus")).toBe(false);
    });
  });

  describe("別の生成器の版の記録の場合", () => {
    const otherGeneratorRecord: PlayRecord = {
      ...record,
      payload: {
        ...record.payload,
        problemIdentity: { ...problemIdentity, generatorVersion: "0" },
      },
    };

    test("記録として読んで評価し、結果画面に出す内容は作り直さないこと", () => {
      const recognized = isSolitairePlayRecord(otherGeneratorRecord);
      const score = getSolitairePlayRecordScore(otherGeneratorRecord);
      const recorded = restoreSolitaireRecordedResult(otherGeneratorRecord);

      expect(recognized).toBe(true);
      expect(score).toBe(81);
      expect(recorded).toBeNull();
    });
  });
});

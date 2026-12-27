import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  createPlayRecordDefinition,
  createPlayRecordValueReader,
  getPlayRecordMetricValue,
} from "@/features/records/play-record-definition";

type SampleRecord = PlayRecord & {
  gameId: "sample";
  payload: {
    difficulty: string;
    performance: { elapsedMs: number; mistakeCount: number };
  };
};

const record: SampleRecord = {
  id: "sample:1",
  gameId: "sample",
  startedAt: 0,
  completedAt: 40_000,
  payloadVersion: 1,
  payload: {
    difficulty: "level-2",
    performance: { elapsedMs: 40_000, mistakeCount: 3 },
  },
};
const otherGameRecord: PlayRecord = { ...record, gameId: "other" };

function isSampleRecord(candidate: PlayRecord): candidate is SampleRecord {
  return candidate.gameId === "sample";
}

const readMistakeCount = createPlayRecordValueReader(
  isSampleRecord,
  ({ payload }) => payload.performance.mistakeCount,
);

const requiredSource = {
  gameId: "sample",
  isRecord: isSampleRecord,
  getScore: createPlayRecordValueReader(isSampleRecord, () => 80),
  getTimeDelta: createPlayRecordValueReader(
    isSampleRecord,
    ({ payload }) => payload.performance.elapsedMs - 60_000,
  ),
};

describe("createPlayRecordValueReader", () => {
  test.each([
    { name: "読める記録から値を求めること", candidate: record, expected: 3 },
    {
      name: "読めない記録には null を返すこと",
      candidate: otherGameRecord,
      expected: null,
    },
  ])("$name", ({ candidate, expected }) => {
    const value = readMistakeCount(candidate);

    expect(value).toBe(expected);
  });
});

describe("createPlayRecordDefinition", () => {
  describe("ゲームが追加の指標と回数を渡さない場合", () => {
    const definition = createPlayRecordDefinition(requiredSource);

    test("自己ベストをスコアの高さと基準時間との差の小ささで比べること", () => {
      const metrics = definition.personalBestMetrics.map(
        ({ id, direction, getValue }) => ({
          id,
          direction,
          value: getValue(record),
        }),
      );

      expect(metrics).toEqual([
        { id: "play-score", direction: "higher", value: 80 },
        { id: "time-delta-ms", direction: "lower", value: -20_000 },
      ]);
    });

    test("難易度ごとに記録を比べること", () => {
      const comparisonKey = definition.getComparisonKey(record);

      expect(comparisonKey).toBe("level-2");
    });

    test("クリアの成績に経過時間だけを返すこと", () => {
      const performance = definition.getClearPerformance(record);

      expect(performance).toEqual({ elapsedMs: 40_000 });
    });

    test("ほかのゲームの記録から値を読まないこと", () => {
      const values = [
        definition.getComparisonKey(otherGameRecord),
        definition.getClearPerformance(otherGameRecord),
      ];

      expect(values).toEqual([null, null]);
    });
  });

  describe("ゲームが追加の指標と回数を渡す場合", () => {
    const definition = createPlayRecordDefinition({
      ...requiredSource,
      additionalMetrics: [
        {
          id: "mistake-count",
          direction: "lower",
          getValue: readMistakeCount,
        },
      ],
      getClearCounts: ({ payload }) => ({
        mistakeCount: payload.performance.mistakeCount,
      }),
    });

    test("追加の指標を共通の指標の後に並べること", () => {
      const ids = definition.personalBestMetrics.map(({ id }) => id);

      expect(ids).toEqual(["play-score", "time-delta-ms", "mistake-count"]);
    });

    test("追加の指標の値を記録から読めること", () => {
      const value = getPlayRecordMetricValue(
        record,
        definition,
        "mistake-count",
      );

      expect(value).toBe(3);
    });

    test("クリアの成績に回数を加えること", () => {
      const performance = definition.getClearPerformance(record);

      expect(performance).toEqual({ elapsedMs: 40_000, mistakeCount: 3 });
    });
  });
});

import type { PlayRecord } from "@/features/records/play-record";
import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import { SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION } from "@/games/shuttle-parking/difficulty";
import {
  createShuttleParkingPlayRecord,
  getShuttleParkingPlayRecordScore,
  getShuttleParkingPlayRecordTimeDelta,
  isShuttleParkingPlayRecord,
  restoreShuttleParkingRecordedResult,
  shuttleParkingPlayRecordDefinition,
} from "@/games/shuttle-parking/play-record";
import {
  decodeShuttleParkingPoolEntry,
  listShuttleParkingPoolEntries,
  restoreShuttleParkingPoolEntry,
} from "@/games/shuttle-parking/problem/problem-pool";
import { calculateShuttleParkingPlayScore } from "@/games/shuttle-parking/score";

const poolEntry = listShuttleParkingPoolEntries("3")[0]!;
const problemIdentity = decodeShuttleParkingPoolEntry(poolEntry);
const { problem, trapWeight } = restoreShuttleParkingPoolEntry(poolEntry);
// 記録の問題の事実は、記録した問題（問題集のレベル3の1問目）のもの。
const speedReference = {
  carCount: problem.lot.cars.length,
  passengerCount: problem.passengers.length,
  trapWeight,
};
// 全員を送り出すには駐車場の車を全部出す。罠に入って待ったで戻した3台の分だけ多い。
const exitCount = problem.lot.cars.length + 3;
const record = createShuttleParkingPlayRecord({
  difficulty: "3",
  problemIdentity,
  speedReference,
  startedAt: 1_000,
  completedAt: 81_000,
  result: {
    elapsedMs: 80_000,
    exitCount,
    blockedExitCount: 2,
    trapCount: 1,
    trapMoveNumbers: [4],
    undoCount: 3,
    restartCount: 0,
  },
});

describe("createShuttleParkingPlayRecord", () => {
  test("問題とプレイの事実を今の版の記録として作ること", () => {
    expect(record).toMatchObject({
      gameId: "shuttle-parking",
      payloadVersion: 1,
      payload: {
        difficulty: "3",
        difficultyModelVersion: SHUTTLE_PARKING_DIFFICULTY_MODEL_VERSION,
        problemIdentity,
        problemFacts: speedReference,
        performance: { trapCount: 1, exitCount },
      },
    });
    expect(isShuttleParkingPlayRecord(record)).toBe(true);
  });
});

describe("isShuttleParkingPlayRecord", () => {
  const invalidCases: readonly [string, PlayRecord][] = [
    ["別のゲーム", { ...record, gameId: "parking-jam" }],
    ["別の payload の版", { ...record, payloadVersion: 2 }],
    [
      "車の数より出庫が少ない",
      {
        ...record,
        payload: {
          ...record.payload,
          performance: {
            ...record.payload.performance,
            exitCount: problem.lot.cars.length - 1,
          },
        },
      },
    ],
    [
      "レベルでない難易度",
      { ...record, payload: { ...record.payload, difficulty: "hard" } },
    ],
    [
      "問題の事実が無い",
      { ...record, payload: { ...record.payload, problemFacts: null } },
    ],
    [
      "罠の重さが無い",
      {
        ...record,
        payload: {
          ...record.payload,
          problemFacts: {
            carCount: speedReference.carCount,
            passengerCount: speedReference.passengerCount,
          },
        },
      },
    ],
    [
      "判定モデル版が無い",
      {
        ...record,
        payload: { ...record.payload, difficultyModelVersion: undefined },
      },
    ],
    [
      "別の採点の版",
      { ...record, payload: { ...record.payload, scoreModelVersion: "3" } },
    ],
  ];

  test.each(invalidCases)("%s 記録を受け付けないこと", (_, value) => {
    const accepted = isShuttleParkingPlayRecord(value);

    expect(accepted).toBe(false);
  });
});

describe("restoreShuttleParkingRecordedResult", () => {
  test("記録の事実から結果を作り直すこと", () => {
    const restored = restoreShuttleParkingRecordedResult(record);

    expect(restored).toMatchObject({
      difficulty: "3",
      problemIdentity,
      result: {
        trapCount: 1,
        speedReference: { carCount: problem.lot.cars.length },
      },
    });
    expect(restored?.result.score.total).toBe(
      getShuttleParkingPlayRecordScore(record),
    );
  });

  test("保存した事実だけから、今の採点規則で評価を求め直すこと", () => {
    const restored = restoreShuttleParkingRecordedResult(record);

    expect(restored?.result.score).toEqual(
      calculateShuttleParkingPlayScore({
        speedReference,
        elapsedMs: 80_000,
        trapCount: 1,
      }),
    );
  });

  test("今の生成器で復元できない問題の記録には null を返すこと", () => {
    const restored = restoreShuttleParkingRecordedResult({
      ...record,
      payload: {
        ...record.payload,
        problemIdentity: {
          generatorVersion: "0",
          seed: "old",
          conditions: { size: 7 },
        },
      },
    });

    expect(restored).toBeNull();
  });
});

describe("shuttleParkingPlayRecordDefinition", () => {
  test("自己ベストの指標を記録の事実から求めること", () => {
    const values = ["play-score", "time-delta-ms", "trap-count"].map(
      (metricId) =>
        getPlayRecordMetricValue(
          record,
          shuttleParkingPlayRecordDefinition,
          metricId,
        ),
    );

    expect(values).toEqual([
      getShuttleParkingPlayRecordScore(record),
      getShuttleParkingPlayRecordTimeDelta(record),
      1,
    ]);
  });

  test("クリアの出来に時間と罠の回数を渡すこと", () => {
    const performance =
      shuttleParkingPlayRecordDefinition.getClearPerformance(record);

    expect(performance).toEqual({ elapsedMs: 80_000, mistakeCount: 1 });
  });
});

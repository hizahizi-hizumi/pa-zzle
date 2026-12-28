import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  _private,
  createLightsOffPlayRecord,
  isLightsOffPlayRecord,
  lightsOffPlayRecordDefinition,
  restoreLightsOffRecordedResult,
} from "@/games/lights-off/play-record";
import type { LightsOffProblemIdentity } from "@/games/lights-off/problem/problem";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import {
  createLightsOffSession,
  getLightsOffSessionResult,
  type LightsOffSession,
  pressLightsOffSessionCell,
} from "@/games/lights-off/session/session";

const { getLightsOffPlayRecordScore, getLightsOffPlayRecordTimeDelta } =
  _private;

const performance = {
  elapsedMs: 80_000,
  pressCount: 12,
  markedCellCount: 8,
  removedMarkCount: 1,
  restartCount: 1,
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
  const removedMarkCount = lightsOffPlayRecordDefinition.personalBestMetrics
    .find(({ id }) => id === "removed-mark-count")
    ?.getValue(record);

  expect(score).toBe(82);
  expect(timeDelta).toBe(10_000);
  expect(removedMarkCount).toBe(1);
});

test("難易度を自己ベストの比較単位にし、手数とミスをクリアの成績に入れないこと", () => {
  const comparisonKey = lightsOffPlayRecordDefinition.getComparisonKey(record);
  const clearPerformance =
    lightsOffPlayRecordDefinition.getClearPerformance(record);

  expect(comparisonKey).toBe("4");
  expect(clearPerformance).toEqual({ elapsedMs: 80_000 });
});

describe("isLightsOffPlayRecord", () => {
  const { board, flags: initialLights } = parseLightsOffGrid([
    "##-",
    "#.#",
    "-##",
  ]);
  const remarkedSession = [0, 1, 0, 0, 1, 8].reduce<LightsOffSession>(
    (session, cellIndex) => pressLightsOffSessionCell(session, cellIndex, 100),
    createLightsOffSession({ board, initialLights }, 0),
  );
  const remarkedResult = getLightsOffSessionResult(remarkedSession);

  test("消した印をすぐ付け直して解いたプレイの記録も認めること", () => {
    const recognized =
      remarkedResult !== null &&
      isLightsOffPlayRecord(
        createLightsOffPlayRecord({
          difficulty: "1",
          problemIdentity,
          startedAt: 0,
          completedAt: 100,
          result: {
            ...remarkedResult,
            workload: { minimumPressCount: 2, imaginedPressCount: 3 },
          },
        }),
      );

    expect(remarkedResult?.removedMarkCount).toBe(1);
    expect(recognized).toBe(true);
  });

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
    [
      "押した回数より多い、残った印と消した印の合計",
      withPerformance({ removedMarkCount: 5 }),
    ],
    ["最少の数より少ない印", withPerformance({ markedCellCount: 5 })],
    ["押した回数より多い印", withPerformance({ pressCount: 8 })],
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
        extraMarkCount: 2,
        timeDeltaMs: 10_000,
        score: { total: 82 },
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

      expect(score).toBe(82);
      expect(restored).toBeNull();
    });
  });
});

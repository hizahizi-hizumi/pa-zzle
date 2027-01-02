import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  createWadoKaichinPlayRecord,
  isWadoKaichinPlayRecord,
  restoreWadoKaichinRecordedResult,
  wadoKaichinPlayRecordDefinition,
} from "@/games/wado-kaichin/play-record";
import { createWadoKaichinProblemIdentity } from "@/games/wado-kaichin/problem/problem";

const problemIdentity = createWadoKaichinProblemIdentity({
  surroundings: { left: "決", top: "限", right: "住", bottom: "着" },
});
const workload = { earliestRank: 2, secondRank: 4, fewestContinuationCount: 6 };
const performance = { elapsedMs: 90_000, mismatchedKanjiCount: 1 };
const record = createWadoKaichinPlayRecord({
  difficulty: "2",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 91_000,
  result: performance,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createWadoKaichinPlayRecord", () => {
  test("完了プレイと遊んだ問題の事実だけを保存用記録へ写すこと", () => {
    const { payload } = record;

    expect(payload).toEqual({
      difficulty: "2",
      problemIdentity,
      workload,
      performance,
    });
    expect(payload.problemIdentity).not.toBe(problemIdentity);
  });
});

describe("isWadoKaichinPlayRecord", () => {
  const cases = [
    ["作った記録", record, true],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    [
      "漢字を読めない問題の",
      withPayload({ problemIdentity: { ...problemIdentity, seed: "決限" } }),
      false,
    ],
    [
      "答えの順番が 0 の",
      withPayload({ workload: { ...workload, earliestRank: 0 } }),
      false,
    ],
    ["思いつきにくさが無い", withPayload({ workload: undefined }), false],
    [
      "合わなかった字の数が無い",
      withPayload({ performance: { elapsedMs: 90_000 } }),
      false,
    ],
    [
      "経過時間が負の",
      withPayload({ performance: { ...performance, elapsedMs: -1 } }),
      false,
    ],
    ["別のゲーム", { ...record, gameId: "takuzu" }, false],
    ["知らない版", { ...record, payloadVersion: 2 }, false],
  ] as const;

  test.each(cases)("%s 記録かを判定すること", (_, value, expected) => {
    const result = isWadoKaichinPlayRecord(value);

    expect(result).toBe(expected);
  });
});

describe("restoreWadoKaichinRecordedResult", () => {
  test("今の版の記録から結果画面の値を作り直すこと", () => {
    const restored = restoreWadoKaichinRecordedResult(record);

    expect(restored?.result).toMatchObject({
      ...performance,
      timeDeltaMs: 64_400,
      score: { total: 45 },
    });
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { ...problemIdentity, generatorVersion: "0" },
    });

    test("記録としては読み、結果画面は作り直さないこと", () => {
      const restored = restoreWadoKaichinRecordedResult(olderRecord);

      expect(isWadoKaichinPlayRecord(olderRecord)).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("wadoKaichinPlayRecordDefinition", () => {
  test.each([
    ["play-score", 45],
    ["time-delta-ms", 64_400],
  ] as const)("%s の指標を保存した事実から求めること", (metricId, expected) => {
    const value = getPlayRecordMetricValue(
      record,
      wadoKaichinPlayRecordDefinition,
      metricId,
    );

    expect(value).toBe(expected);
  });

  test("難易度ごとに自己ベストを比べること", () => {
    const key = wadoKaichinPlayRecordDefinition.getComparisonKey(record);

    expect(key).toBe("2");
  });
});

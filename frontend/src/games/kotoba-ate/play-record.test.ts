import { createKotobaAteResult } from "@/games/kotoba-ate/play/use-kotoba-ate-play";
import {
  createKotobaAtePlayRecord,
  getKotobaAtePlayRecordScore,
  getKotobaAtePlayRecordTimeDelta,
  isKotobaAtePlayRecord,
  kotobaAtePlayRecordDefinition,
  restoreKotobaAteRecordedResult,
} from "@/games/kotoba-ate/play-record";
import { createKotobaAteProblemIdentity } from "@/games/kotoba-ate/problem/problem";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { createProblemId } from "@/games/problem-id";

const answer = "か".repeat(KOTOBA_ATE_WORD_LENGTH);
const problemIdentity = createKotobaAteProblemIdentity({
  opener: "あ".repeat(KOTOBA_ATE_WORD_LENGTH),
  answer,
});
const targetGuessCount = 4;
const performance = { elapsedMs: 210_000, guessCount: 5 };
const result = createKotobaAteResult(performance, targetGuessCount);
const record = createKotobaAtePlayRecord({
  difficulty: "3",
  problemIdentity,
  targetGuessCount,
  startedAt: 1_000,
  completedAt: 211_000,
  result,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createKotobaAtePlayRecord", () => {
  test("遊んだ問題とプレイの事実だけを保存し、評価を保存しないこと", () => {
    const { payload } = record;

    expect(payload).toEqual({
      difficulty: "3",
      problemIdentity,
      targetGuessCount,
      performance,
    });
  });

  test("記録の ID に、答えの言葉を出さずに問題 ID を使うこと", () => {
    const { id } = record;

    expect(id).toBe(
      `kotoba-ate:1000:211000:${createProblemId(problemIdentity)}`,
    );
    expect(id).not.toContain(answer);
  });
});

describe("isKotobaAtePlayRecord", () => {
  test.each([
    ["作った記録", record, true],
    ["ほかのゲームの記録", { ...record, gameId: "nanpure" }, false],
    ["知らない版の記録", { ...record, payloadVersion: 99 }, false],
    ["難易度の無い記録", withPayload({ difficulty: undefined }), false],
    ["目安の回数の無い記録", withPayload({ targetGuessCount: 0 }), false],
    [
      "入れた回数が0の記録",
      withPayload({ performance: { ...performance, guessCount: 0 } }),
      false,
    ],
  ])("%s を見分けること", (_, value, expected) => {
    const accepted = isKotobaAtePlayRecord(value);

    expect(accepted).toBe(expected);
  });
});

const otherGameRecord = { ...record, gameId: "nanpure" };

describe("getKotobaAtePlayRecordScore", () => {
  test("保存した事実から、結果画面と同じ点を導くこと", () => {
    const score = getKotobaAtePlayRecordScore(record);

    expect(score).toBe(result.score.total);
  });

  test("ほかのゲームの記録には値を返さないこと", () => {
    const score = getKotobaAtePlayRecordScore(otherGameRecord);

    expect(score).toBeNull();
  });
});

describe("getKotobaAtePlayRecordTimeDelta", () => {
  test("保存した事実から、結果画面と同じ基準時間との差を導くこと", () => {
    const timeDeltaMs = getKotobaAtePlayRecordTimeDelta(record);

    expect(timeDeltaMs).toBe(result.timeDeltaMs);
  });

  test("ほかのゲームの記録には値を返さないこと", () => {
    const timeDeltaMs = getKotobaAtePlayRecordTimeDelta(otherGameRecord);

    expect(timeDeltaMs).toBeNull();
  });
});

describe("restoreKotobaAteRecordedResult", () => {
  test("今の版の記録から、遊んだ直後と同じ結果を作り直すこと", () => {
    const restored = restoreKotobaAteRecordedResult(record);

    expect(restored).toEqual({ difficulty: "3", problemIdentity, result });
  });

  describe("別の版の識別情報を持つ記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { generatorVersion: "0", seed: "old", conditions: {} },
    });

    test("記録として残し、結果は作り直さないこと", () => {
      const accepted = isKotobaAtePlayRecord(olderRecord);
      const restored = restoreKotobaAteRecordedResult(olderRecord);

      expect(accepted).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("kotobaAtePlayRecordDefinition", () => {
  test("図鑑の出来に、時間だけを渡すこと", () => {
    const clearPerformance =
      kotobaAtePlayRecordDefinition.getClearPerformance(record);

    expect(clearPerformance).toEqual({ elapsedMs: performance.elapsedMs });
  });

  test("難易度ごとに自己ベストを比べること", () => {
    const comparisonKey =
      kotobaAtePlayRecordDefinition.getComparisonKey(record);

    expect(comparisonKey).toBe("3");
  });
});

import type { DifficultyLevel } from "@/games/difficulty";
import { assessTsumeReversiDifficulty } from "@/games/tsume-reversi/difficulty";
import type { TsumeReversiDifficultyFeatures } from "@/games/tsume-reversi/problem/difficulty-analysis";

type FeatureChanges = Partial<
  Omit<TsumeReversiDifficultyFeatures, "readingDepths">
> & {
  readingDepth?: number;
  otherDepths?: Partial<TsumeReversiDifficultyFeatures["readingDepths"]>;
};

/** 手数と空きが、レベル2から5のどの範囲にも入る問題。 */
function assess({
  readingDepth = 1,
  otherDepths,
  ...changes
}: FeatureChanges): string {
  const assessment = assessTsumeReversiDifficulty({
    status: "analyzed",
    features: {
      emptyCellCount: 6,
      blackTurnCount: 4,
      firstMoveCount: 4,
      rightFirstMoveCount: 1,
      readingDepths: {
        standard: readingDepth,
        ignoringFlips: readingDepth,
        seeingFixedStones: readingDepth,
        seeingLostEdges: readingDepth,
        facingBestReplies: readingDepth,
        ...otherDepths,
      },
      forcedReplyCount: 1,
      forcedChoiceCount: 1,
      answerSplitCount: 1,
      randomClearRate: 0.004,
      mostFlipsClearRate: 0,
      readPositionCount: 100,
      ...changes,
    },
  });
  if (assessment.status === "classified") return assessment.difficulty;
  return assessment.status === "out-of-range"
    ? assessment.reason
    : assessment.status;
}

describe("assessTsumeReversiDifficulty", () => {
  const depthCases = [
    ["2", 1],
    ["3", 2],
    ["4", 3],
    ["5", 4],
    ["5", 5],
  ] as const satisfies readonly (readonly [DifficultyLevel, number])[];

  test.each(depthCases)(
    "手数と空きが同じでも、レベル %s を読みの長さ %i で分けること",
    (expected, readingDepth) => {
      const outcome = assess({ readingDepth });

      expect(outcome).toBe(expected);
    },
  );

  const levelOne = {
    emptyCellCount: 5,
    blackTurnCount: 3,
    forcedReplyCount: 0,
  } as const;

  const boundaryCases = [
    ["白が一度も打たない短い問題", levelOne, "1"],
    [
      "多く返す手でも解ける短い問題",
      { ...levelOne, mostFlipsClearRate: 1, randomClearRate: 0.8 },
      "1",
    ],
    [
      "多く返す手でも解ける長い問題",
      { mostFlipsClearRate: 0.5 },
      "unlisted-combination",
    ],
    [
      "どこに打ってもほぼ解ける短い問題",
      { ...levelOne, mostFlipsClearRate: 1, randomClearRate: 0.81 },
      "unlisted-combination",
    ],
    ["どこにもはずれの手が無い問題", { randomClearRate: 1 }, "no-wrong-move"],
    [
      "乱数で当たりやすいレベル3の問題",
      { readingDepth: 2, randomClearRate: 0.051 },
      "unlisted-combination",
    ],
    [
      "白が打たずに済むレベル4の長さの問題",
      { readingDepth: 3, forcedReplyCount: 0 },
      "unlisted-combination",
    ],
    [
      "打ち返しで答えが変わらないレベル5の長さの問題",
      { readingDepth: 4, answerSplitCount: 0 },
      "unlisted-combination",
    ],
    ["6手先まで読む問題", { readingDepth: 6 }, "unlisted-combination"],
    ["空きが11マスの問題", { emptyCellCount: 11 }, "unlisted-combination"],
  ] as const satisfies readonly (readonly [string, FeatureChanges, string])[];

  test.each(boundaryCases)(
    "%sを %j から判定すること",
    (_, changes, expected) => {
      const outcome = assess(changes);

      expect(outcome).toBe(expected);
    },
  );

  const styles = [
    "ignoringFlips",
    "seeingFixedStones",
    "seeingLostEdges",
    "facingBestReplies",
  ] as const;

  test.each(styles)(
    "%s の読み方で別のレベルになる問題は、難易度を決めないこと",
    (style) => {
      const outcome = assess({ readingDepth: 3, otherDepths: { [style]: 2 } });

      expect(outcome).toBe("unsupported");
    },
  );

  test("読みの長さが違っても、どの読み方でもレベル5なら、レベル5とすること", () => {
    const outcome = assess({
      readingDepth: 5,
      otherDepths: { seeingFixedStones: 4 },
    });

    expect(outcome).toBe("5");
  });

  test("問題にならない盤を、そのまま返すこと", () => {
    const assessment = assessTsumeReversiDifficulty({ status: "invalid" });

    expect(assessment).toEqual({ status: "invalid" });
  });
});

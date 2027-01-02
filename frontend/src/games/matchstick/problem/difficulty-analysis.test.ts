import {
  assessMatchstickDifficulty,
  isSteadyMatchstickLevel,
} from "@/games/matchstick/difficulty";
import { analyzeMatchstickDifficulty } from "@/games/matchstick/problem/difficulty-analysis";
import difficultyReference from "@/games/matchstick/problem/generation/difficulty-reference.json";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import type { MatchstickMoveLimit } from "@/games/matchstick/puzzle/moves";

// difficulty-reference.json は、docs/パズル/導入調査/マッチ棒パズル/調査コード/matchstick_reading_count.py の reference で作る。
// 製品のコードとは別の手順で数えた期待値で、調査で抜き出した問題と、レベルの境目の近くの問題が入っている。

function analyze(startEquation: string, moveLimit: number) {
  return analyzeMatchstickDifficulty({
    startBoard: createMatchstickBoard(startEquation),
    moveLimit: moveLimit as MatchstickMoveLimit,
  });
}

describe("analyzeMatchstickDifficulty", () => {
  test("期待値の成り立たない問題を、同じ理由で外すこと", () => {
    const reasons = difficultyReference.invalid.map(
      ([startEquation, moveLimit]) => {
        const analysis = analyze(startEquation as string, moveLimit as number);
        return analysis.status === "invalid" ? analysis.reason : null;
      },
    );

    expect(reasons).toEqual(
      difficultyReference.invalid.map(([, , reason]) => reason),
    );
  });

  test("期待値の問題の、答え・特徴・レベルと、レベルが数え方で変わるかが同じになること", () => {
    const analyzed = difficultyReference.analyzed.map(
      ([startEquation, moveLimit]) => {
        const analysis = analyze(startEquation as string, moveLimit as number);
        if (analysis.status === "invalid") {
          return [startEquation, moveLimit, analysis.reason];
        }
        const { answerEquation, features } = analysis;
        const assessment = assessMatchstickDifficulty(analysis);
        return [
          startEquation,
          moveLimit,
          answerEquation,
          features.changedCharacterCount,
          features.operatorChange,
          features.readableEquationCount,
          features.calculationCountByEnd.first,
          features.calculationCountByEnd.last,
          features.unfilteredCalculationCount,
          features.plainAnswer,
          assessment.status === "classified" ? assessment.difficulty : null,
          isSteadyMatchstickLevel(features),
        ];
      },
    );

    expect(analyzed).toEqual(difficultyReference.analyzed);
  });

  const handCountedCases = [
    // 1けた−2けたは負なので「−」は「＝」に、もとの「＝」は「−」に変わる。この2字と、もう1字だけが変わる式は
    // 2=10-8・2=19-8・2=76-8・3=16-8 の4通りで、答えは平均して2.5番目。
    ["2-16=8", "2=10-8", { first: 2.5, last: 2.5 }, 2.5],
    // 2けた＋1けたは1けたにならないので「−」に変わり、十の位は1と決まる。2字までの式で、その見当に1回、一の位の7と6に1回、
    // 「＝」を動かした 77=7+6 の十の位に1回。3字の式は、一の位の2つ目と3つ目が 36・78・96 の3通りで、平均して2番目。
    // 右の字を計算で出すと、一の位は 37・73・79・97 の4通りになる。
    ["77+7=6", "13-7=6", { first: 5, last: 5.5 }, 19.5],
    // 2字の式は 10=8+1 だけで、十の位と一の位に1回ずつ。3字の式は、十の位の1に1回と、一の位の 00・06・09・68・98 の5通り。
    // 左の字を計算で出すと、一の位は 04・07・64・67・94・97・87 の7通りになる。
    ["10+8=1", "10-6=4", { first: 6.5, last: 5.5 }, 6],
  ] as const;

  test.each(handCountedCases)(
    "%s の計算の数が、手で数えた数になること",
    (startEquation, answerEquation, calculationCountByEnd, unfiltered) => {
      const analysis = analyze(startEquation, 2);

      expect(analysis).toMatchObject({
        status: "analyzed",
        answerEquation,
        features: {
          calculationCountByEnd,
          unfilteredCalculationCount: unfiltered,
        },
      });
    },
  );

  test("計算の合っている式から始まる問題を外すこと", () => {
    const analysis = analyze("7-1=6", 1);

    expect(analysis).toEqual({ status: "invalid", reason: "already-correct" });
  });
});

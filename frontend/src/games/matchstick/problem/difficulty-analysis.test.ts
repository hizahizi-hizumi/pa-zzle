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

  // 式は、始めの式からちょうど2本を動かして書けて、十の位を見ても捨てられないもの。□ は計算で出す字。
  const handCountedCases = [
    // 1けた−2けたは負なので、「−」が「＝」に、もとの「＝」が「−」に変わる。この2字と、もう1字だけが変わる式は
    // 2=10-8・2=19-8・3=16-8 の3通り。平均して2番目。
    ["2-16=8", "2=10-8", { first: 2, last: 2 }, 2],
    // 2けた＋1けたは1けたにならないので「−」に変わり、引いて1けたになるのは10台だけ。13-7=6 と 17-3=6 の2通り。
    ["77+7=6", "13-7=6", { first: 1.5, last: 1.5 }, 9],
    // 2字違いの 10=8+1 を先に確かめる。3字違いは、右を出すと 10-0=□・10-6=□・10-9=□・16-8=□・19-8=□ の5回、
    // 左を出すと 10□0=4・10□6=4・10□9=4・1□-8=7 の4回。□ が記号なら、「＋」と「−」のどちらで合うかを見る。
    ["10+8=1", "10-6=4", { first: 3.5, last: 4 }, 5.5],
    // 2字違いは、右を出すと 28-2□=8・68-□1=8・9□-91=8・98-91=□ の4回。1字違いの式は無い。
    ["28-91=8", "99-91=8", { first: 4.5, last: 2.5 }, 9.5],
    // 2字違いは、右を出すと 30-□=24・46-8=□4・49-8=□4 の3回。左を出すと □0-0・□0-6・□0-9・4□-8=34 の4回。
    ["40-8=24", "30-6=24", { first: 2.5, last: 2 }, 12.5],
    // 1字違いの 3+□4=61 を先に確かめると平均3回。順を気にしなければ、右を出すと 3+24=2□・3+24=3□・3+□4=61・9+24=□1 の、
    // 左を出すと 3+24=□7・3+□4=61・□+24=21・□+24=31 の、どちらも4回の真ん中なので、こちらの方が少ない。
    ["3+24=61", "3+24=27", { first: 2.5, last: 2.5 }, 11.5],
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

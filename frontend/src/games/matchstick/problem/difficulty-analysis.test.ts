import { assessMatchstickDifficulty } from "@/games/matchstick/difficulty";
import { analyzeMatchstickDifficulty } from "@/games/matchstick/problem/difficulty-analysis";
import difficultyReference from "@/games/matchstick/problem/generation/difficulty-reference.json";
import { createMatchstickBoard } from "@/games/matchstick/puzzle/equation";
import type { MatchstickMoveLimit } from "@/games/matchstick/puzzle/moves";

// 期待値は docs/パズル/導入調査/マッチ棒パズル/調査コード/matchstick_difficulty.py の記録。
// difficulty-reference.json は、同じ場所の matchstick_difficulty.expected.json の 480 問から、突き合わせる項目だけを残したもの。

function analyze(startEquation: string, moveLimit: number) {
  return analyzeMatchstickDifficulty({
    startBoard: createMatchstickBoard(startEquation),
    moveLimit: moveLimit as MatchstickMoveLimit,
  });
}

describe("analyzeMatchstickDifficulty", () => {
  test("調査で記録した成り立たない問題を、同じ理由で外すこと", () => {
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

  test("調査で記録した問題の、答え・特徴・レベルが同じになること", () => {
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
          features.calculationCount,
          features.unfilteredCalculationCount,
          features.plainAnswer,
          assessment.status === "classified" ? assessment.difficulty : null,
        ];
      },
    );

    expect(analyzed).toEqual(difficultyReference.analyzed);
  });

  test("計算の合っている式から始まる問題を外すこと", () => {
    const analysis = analyze("7-1=6", 1);

    expect(analysis).toEqual({ status: "invalid", reason: "already-correct" });
  });
});

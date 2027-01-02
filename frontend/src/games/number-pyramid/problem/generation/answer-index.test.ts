import {
  hasUniqueNumberPyramidAnswer,
  stackNumberPyramidBase,
} from "@/games/number-pyramid/problem/generation/answer-index";
import { showNumberPyramidClues } from "@/games/number-pyramid/problem/generation/candidate";
import { referenceProblems } from "@/games/number-pyramid/problem/generation/reference-problems.test-support";
import { listNumberPyramidAnswers } from "@/games/number-pyramid/problem/generation/solver";

describe("hasUniqueNumberPyramidAnswer", () => {
  /** 調査の問題から見せる数を1つずつ減らし、答えが1つのものと複数のものを作る。 */
  const variants = referenceProblems.flatMap(({ expected }) =>
    expected.clues.map((removed) => ({
      answer: {
        baseSize: expected.bottom.length,
        cells: stackNumberPyramidBase(expected.bottom),
      },
      clueCellIndices: new Set(
        expected.clues.filter((cellIndex) => cellIndex !== removed),
      ),
    })),
  );

  test("答えを数え上げた結果と、いつも一致すること", () => {
    const unique = variants.map(({ answer, clueCellIndices }) =>
      hasUniqueNumberPyramidAnswer(
        answer.baseSize,
        answer.cells,
        clueCellIndices,
      ),
    );
    const counted = variants.map(
      ({ answer, clueCellIndices }) =>
        listNumberPyramidAnswers(
          showNumberPyramidClues(answer, clueCellIndices),
          2,
        ).length === 1,
    );

    expect(unique).toEqual(counted);
    expect(new Set(unique).size).toBe(2);
  });
});

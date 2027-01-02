import { assessNumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import { stackNumberPyramidBase } from "@/games/number-pyramid/problem/generation/answer-index";
import { showNumberPyramidClues } from "@/games/number-pyramid/problem/generation/candidate";
import {
  enumerateNumberPyramidProblems,
  listNumberPyramidAnswersUpToMirror,
} from "@/games/number-pyramid/problem/generation/enumeration";

describe("listNumberPyramidAnswersUpToMirror", () => {
  test("左右の裏返しを除いて、全部の答えを挙げること", () => {
    const answers = listNumberPyramidAnswersUpToMirror(4);

    expect(answers).toHaveLength((9 * 8 * 7 * 6) / 2);
  });
});

describe("enumerateNumberPyramidProblems", () => {
  const baseValues = [3, 1, 9, 4];
  const cells = stackNumberPyramidBase(baseValues);

  test("見せるマスの全部の組を1つずつ調べた結果と、一致すること", () => {
    const enumerated = enumerateNumberPyramidProblems(baseValues)
      .map(
        ({ difficulty, clueCellIndices }) =>
          `${difficulty}:${clueCellIndices.join()}`,
      )
      .sort();
    const assessed = Array.from({ length: 2 ** cells.length }, (_, mask) =>
      [...cells.keys()].filter((cellIndex) => (mask >> cellIndex) & 1),
    )
      .flatMap((clueCellIndices) => {
        const assessment = assessNumberPyramidDifficulty(
          showNumberPyramidClues(
            { baseSize: baseValues.length, cells },
            new Set(clueCellIndices),
          ),
        );
        return assessment.status === "classified"
          ? [`${assessment.difficulty}:${clueCellIndices.join()}`]
          : [];
      })
      .sort();

    expect(enumerated.length).toBeGreaterThan(0);
    expect(enumerated).toEqual(assessed);
  });
});

import { assessNumberPyramidDifficulty } from "@/games/number-pyramid/difficulty";
import { stackNumberPyramidBase } from "@/games/number-pyramid/problem/generation/answer-index";
import {
  generateNumberPyramidCandidate,
  type NumberPyramidCandidate,
  showNumberPyramidClues,
} from "@/games/number-pyramid/problem/generation/candidate";

describe("generateNumberPyramidCandidate", () => {
  const levels = [
    ["1", 4],
    ["3", 5],
  ] as const;

  function generateFirst(
    difficulty: (typeof levels)[number][0],
    baseSize: (typeof levels)[number][1],
  ): NumberPyramidCandidate[] {
    return Array.from({ length: 12 }, (_, index) =>
      generateNumberPyramidCandidate({ difficulty, baseSize, index }),
    ).filter((candidate) => candidate !== null);
  }

  test.each(levels)(
    "レベル %s・下の段%iマスを狙った候補は、答えが1つで、そのレベルに分類されること",
    (difficulty, baseSize) => {
      const candidates = generateFirst(difficulty, baseSize);
      const assessed = candidates.map(({ baseValues, clueCellIndices }) => {
        const assessment = assessNumberPyramidDifficulty(
          showNumberPyramidClues(
            { baseSize, cells: stackNumberPyramidBase(baseValues) },
            new Set(clueCellIndices),
          ),
        );
        return assessment.status === "classified"
          ? assessment.difficulty
          : assessment.status;
      });

      expect(assessed.length).toBeGreaterThan(0);
      expect(assessed).toEqual(candidates.map(() => difficulty));
    },
  );

  test("同じ番号から、いつも同じ候補を作ること", () => {
    const first = generateFirst("1", 4);
    const second = generateFirst("1", 4);

    expect(second).toEqual(first);
  });
});

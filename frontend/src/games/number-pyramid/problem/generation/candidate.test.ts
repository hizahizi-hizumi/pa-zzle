import {
  assessNumberPyramidDifficulty,
  type NumberPyramidDifficulty,
} from "@/games/number-pyramid/difficulty";
import { stackNumberPyramidBase } from "@/games/number-pyramid/problem/generation/answer-index";
import {
  generateNumberPyramidCandidate,
  type NumberPyramidCandidate,
  showNumberPyramidClues,
} from "@/games/number-pyramid/problem/generation/candidate";
import type { NumberPyramidBaseSize } from "@/games/number-pyramid/problem/problem";

describe("generateNumberPyramidCandidate", () => {
  const firstIndices = Array.from({ length: 12 }, (_, index) => index);

  function generate(
    difficulty: NumberPyramidDifficulty,
    baseSize: NumberPyramidBaseSize,
    indices: readonly number[],
  ): NumberPyramidCandidate[] {
    return indices
      .map((index) =>
        generateNumberPyramidCandidate({ difficulty, baseSize, index }),
      )
      .filter((candidate) => candidate !== null);
  }

  // レベル 4・5 は当たる番号が少ないので、当たる番号を1つずつ選んである。
  const levels = [
    ["1", 4, firstIndices],
    ["4", 6, [3881]],
    ["5", 6, [2296]],
  ] as const;

  test.each(levels)(
    "レベル %s・下の段%iマスを狙った候補は、答えが1つで、そのレベルに分類されること",
    (difficulty, baseSize, indices) => {
      const candidates = generate(difficulty, baseSize, indices);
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
    const first = generate("1", 4, firstIndices);
    const second = generate("1", 4, firstIndices);

    expect(second).toEqual(first);
  });
});

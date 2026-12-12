import { countLightUpSolutions } from "@/games/light-up/problem/generation/exact-solver";
import { createLightUpReadingBoard } from "@/games/light-up/problem/generation/reading-board";
import researchCases from "@/games/light-up/problem/generation/research-difficulty-cases.json";

const generatedCases = researchCases.cases.flatMap((researchCase) =>
  "solutionCount" in researchCase ? [researchCase] : [],
);

describe("countLightUpSolutions", () => {
  test.each(generatedCases)(
    "調査の解探索と同じ解の数と局面の数になること（$source）",
    ({ rows, solutionCount, exactNodeCount, exceededNodeLimit }) => {
      const result = countLightUpSolutions(createLightUpReadingBoard(rows));

      expect(result).toEqual({
        solutionCount,
        nodeCount: exactNodeCount,
        exceededNodeLimit,
      });
    },
  );

  test("答えが2つある盤面で、2つ目を見つけた所で止めること", () => {
    const board = createLightUpReadingBoard(["..", ".."]);

    const result = countLightUpSolutions(board);

    expect(result.solutionCount).toBe(2);
  });

  test("局面の数が上限を超えたら打ち切ったと返すこと", () => {
    const board = createLightUpReadingBoard(["....", "....", "....", "...."]);

    const result = countLightUpSolutions(board, 1_000, 3);

    expect(result).toMatchObject({ nodeCount: 4, exceededNodeLimit: true });
  });
});

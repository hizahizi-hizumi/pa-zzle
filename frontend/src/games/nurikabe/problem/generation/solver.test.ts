import { countNurikabeSolutions } from "@/games/nurikabe/problem/generation/solver";
import type { NurikabeProblem } from "@/games/nurikabe/problem/problem";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";
import { isNurikabeSolved } from "@/games/nurikabe/puzzle/rules";

/** 解き手の推論を使わない照らし合わせにするため、数字の無いマスの塗り分けをすべて決まりの判定に当てる。 */
function countSolutionsByAllPaintings(problem: NurikabeProblem): number {
  const { width, height, clues } = problem;
  const openCells = [...clues.keys()].filter((cell) => clues[cell] === null);
  let count = 0;
  for (let painting = 0; painting < 2 ** openCells.length; painting += 1) {
    const seaCells = new Set(
      openCells.filter((_, order) => (painting >> order) & 1),
    );
    const cells = clues.map((_, cell) =>
      seaCells.has(cell) ? "sea" : "island",
    );
    if (isNurikabeSolved(problem, { width, height, cells })) {
      count += 1;
    }
  }
  return count;
}

/** 3×3 に、1〜9 の数字を1つ置いた盤と、1〜3 の数字を2つ置いた盤のすべて。 */
function listSmallProblems(): NurikabeProblem[] {
  const cells = Array.from({ length: 9 }, (_, cell) => cell);
  const noClues: (number | null)[] = cells.map(() => null);
  const singles = cells.flatMap((cell) =>
    cells.map((clue) => noClues.with(cell, clue + 1)),
  );
  const pairs = cells.flatMap((first) =>
    cells
      .slice(first + 1)
      .flatMap((second) =>
        [1, 2, 3].flatMap((firstClue) =>
          [1, 2, 3].map((secondClue) =>
            noClues.with(first, firstClue).with(second, secondClue),
          ),
        ),
      ),
  );
  return [...singles, ...pairs].map((clues) => ({
    width: 3,
    height: 3,
    clues,
  }));
}

describe("countNurikabeSolutions", () => {
  const cases = [
    [
      "答えが1つの",
      1,
      parseNurikabeClueRows([
        ".......",
        "...5.2.",
        ".......",
        ".1.....",
        "....1..",
        "1..2.3.",
        ".......",
      ]),
    ],
    ["答えが2つ以上ある", 2, parseNurikabeClueRows(["...", ".2.", "..."])],
    ["答えが無い", 0, parseNurikabeClueRows(["2.", ".2"])],
  ] as const;

  test.each(cases)("%s問題で %i を返すこと", (_, expected, problem) => {
    const count = countNurikabeSolutions(problem);

    expect(count).toBe(expected);
  });

  describe("3×3 の盤の場合", () => {
    const problems = listSmallProblems().map((problem) => ({
      problem,
      solutionCount: Math.min(countSolutionsByAllPaintings(problem), 2),
    }));

    test.each([0, 1, 2])(
      "塗り分けを全部調べて答えが %i（2は2つ以上）になる盤で、同じ数を返すこと",
      (solutionCount) => {
        const targets = problems.filter(
          (small) => small.solutionCount === solutionCount,
        );

        const counts = targets.map(({ problem }) =>
          countNurikabeSolutions(problem),
        );

        expect(targets).not.toHaveLength(0);
        expect(new Set(counts)).toEqual(new Set([solutionCount]));
      },
    );
  });

  describe("推論だけでは決まらない盤の場合", () => {
    const branchingProblem = parseNurikabeClueRows([
      "....",
      "..4.",
      "....",
      "....",
    ]);

    test("調べる分岐の上限を超えると、数え切れないことを返すこと", () => {
      const count = countNurikabeSolutions(branchingProblem, 2, 1);

      expect(count).toBeNull();
    });
  });
});

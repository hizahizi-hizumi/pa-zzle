import { playNurikabeByTrial } from "@/games/nurikabe/problem/generation/trial-solver";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";
import { createProblemSeededRandom } from "@/games/problem-seed";

describe("playNurikabeByTrial", () => {
  const problem = parseNurikabeClueRows([
    ".......",
    "...5.2.",
    ".......",
    ".1.....",
    "....1..",
    "1..2.3.",
    ".......",
  ]);
  const cellCount = problem.width * problem.height;

  test("同じ乱数の列で同じ結果になること", () => {
    const first = playNurikabeByTrial(problem, createProblemSeededRandom("d"));
    const second = playNurikabeByTrial(problem, createProblemSeededRandom("d"));

    expect(second).toEqual(first);
  });

  test("試し置きで違反が見えたら戻して、解き切ること", () => {
    const { solved, undoCount } = playNurikabeByTrial(
      problem,
      createProblemSeededRandom("d"),
    );

    expect(solved).toBe(true);
    expect(undoCount).toBeGreaterThan(0);
  });

  test("塗った回数がマスの数の3倍を超えると、解けていなくても打ち切ること", () => {
    const { solved, paintCount } = playNurikabeByTrial(
      problem,
      createProblemSeededRandom("c"),
    );

    expect(solved).toBe(false);
    expect(paintCount).toBeGreaterThan(cellCount * 3);
  });
});

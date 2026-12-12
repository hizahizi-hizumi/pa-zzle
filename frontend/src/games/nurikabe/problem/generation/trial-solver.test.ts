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

  test("同じ乱数の列で同じ結果になること", () => {
    const first = playNurikabeByTrial(
      problem,
      createProblemSeededRandom("trial"),
    );
    const second = playNurikabeByTrial(
      problem,
      createProblemSeededRandom("trial"),
    );

    expect(second).toEqual(first);
  });

  test("試し置きで違反が見えたら戻して、レベル1の問題を解き切る回があること", () => {
    const plays = ["a", "b", "c", "d", "e"].map((seed) =>
      playNurikabeByTrial(problem, createProblemSeededRandom(seed)),
    );

    expect(plays.some(({ solved }) => solved)).toBe(true);
    expect(plays.some(({ undoCount }) => undoCount > 0)).toBe(true);
  });

  test("塗った回数がマスの数の3倍を超えたら打ち切ること", () => {
    const ambiguous = parseNurikabeClueRows(["...", ".2.", "..."]);

    const play = playNurikabeByTrial(
      ambiguous,
      createProblemSeededRandom("cap"),
    );

    expect(play.paintCount).toBeLessThanOrEqual(3 * 9 + 9);
  });
});

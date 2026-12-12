import { countNurikabeSolutions } from "@/games/nurikabe/problem/generation/solver";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";

describe("countNurikabeSolutions", () => {
  test("答えが1つの問題で 1 を返すこと", () => {
    const problem = parseNurikabeClueRows([
      ".......",
      "...5.2.",
      ".......",
      ".1.....",
      "....1..",
      "1..2.3.",
      ".......",
    ]);

    const count = countNurikabeSolutions(problem);

    expect(count).toBe(1);
  });

  test("答えが2つ以上ある問題で、数える上限の 2 を返すこと", () => {
    const problem = parseNurikabeClueRows(["...", ".2.", "..."]);

    const count = countNurikabeSolutions(problem);

    expect(count).toBe(2);
  });

  test("答えが無い問題で 0 を返すこと", () => {
    const problem = parseNurikabeClueRows(["2.", ".2"]);

    const count = countNurikabeSolutions(problem);

    expect(count).toBe(0);
  });
});

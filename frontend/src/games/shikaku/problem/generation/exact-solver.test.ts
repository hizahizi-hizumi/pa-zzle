import { countShikakuSolutions } from "@/games/shikaku/problem/generation/exact-solver";
import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";

describe("countShikakuSolutions", () => {
  const cases = [
    ["答えが1つの盤面", ["4.2", "...", ".3."], 1],
    ["縦にも横にも切れる盤面", ["2.", ".2"], 2],
    ["数字の合計は合うが切り分けられない盤面", ["3.", ".."], 0],
  ] as const;

  test.each(cases)("%s の答えを2つまで数えること", (_, rows, expected) => {
    const result = countShikakuSolutions(
      createShikakuReadingBoard(parseShikakuBoard(rows)),
    );

    expect(result).toMatchObject({
      solutionCount: expected,
      exceededNodeLimit: false,
    });
  });

  test("局面の上限を超えたら、数え切れていないと返すこと", () => {
    const result = countShikakuSolutions(
      createShikakuReadingBoard(parseShikakuBoard(["4.2", "...", ".3."])),
      2,
      1,
    );

    expect(result.exceededNodeLimit).toBe(true);
  });
});

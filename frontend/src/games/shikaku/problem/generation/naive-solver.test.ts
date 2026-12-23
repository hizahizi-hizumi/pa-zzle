import { createProblemSeededRandom } from "@/games/problem-seed";
import {
  playShikakuNaively,
  shikakuNaiveStrategies,
} from "@/games/shikaku/problem/generation/naive-solver";
import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import researchCases from "@/games/shikaku/problem/generation/research-difficulty-cases.json";
import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";

/** 調査の問題のうち、2手先が何度も要る L5 の1問。 */
const encodedBoard =
  researchCases.cases.find(({ source }) => source === "50002431")?.board ?? "";
const boardNeedingLookahead = createShikakuReadingBoard(
  parseShikakuBoard(encodedBoard.split("/")),
);

describe("playShikakuNaively", () => {
  test.each(shikakuNaiveStrategies)(
    "%s で、行き詰まったら戻しながら解き切ること",
    (strategy) => {
      const results = Array.from({ length: 5 }, (_, attempt) =>
        playShikakuNaively(
          boardNeedingLookahead,
          strategy,
          createProblemSeededRandom(`naive:${attempt}`),
          2_000,
        ),
      );

      expect(results.every(({ solved }) => solved)).toBe(true);
      expect(results.some(({ undoCount }) => undoCount > 0)).toBe(true);
    },
  );

  test("置く回数の上限に達したら、解けていないと返すこと", () => {
    const result = playShikakuNaively(
      boardNeedingLookahead,
      "random",
      createProblemSeededRandom("naive-budget"),
      1,
    );

    expect(result.solved).toBe(false);
  });
});

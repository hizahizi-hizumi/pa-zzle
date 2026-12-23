import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import researchCases from "@/games/shikaku/problem/generation/research-difficulty-cases.json";
import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";

describe("createShikakuReadingBoard", () => {
  test("調査の全問で、数字ごとの置き方の数が調査と一致すること", () => {
    const placementCounts = researchCases.cases.map(({ board }) =>
      createShikakuReadingBoard(
        parseShikakuBoard(board.split("/")),
      ).initialState.map(({ length }) => length),
    );

    expect(placementCounts).toEqual(
      researchCases.cases.map((researchCase) => researchCase.placementCounts),
    );
  });
});

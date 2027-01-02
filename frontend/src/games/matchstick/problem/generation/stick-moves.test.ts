import {
  countStickPlacements,
  listTextsByMovingSticks,
} from "@/games/matchstick/problem/generation/stick-moves";
import {
  createMatchstickBoard,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";

describe("listTextsByMovingSticks", () => {
  test("動いた棒の数ごとに、どの字も読める並びだけを集めること", () => {
    const [oneMove, twoMoves] = listTextsByMovingSticks(
      createMatchstickBoard("6-1"),
      2,
      (cell) => readMatchstickEquation([cell]),
    );

    // 「−」の横棒を隣の横の場所へずらしただけの並びは、動いていないとして数えない。
    expect(oneMove).toContain("9-1");
    expect(oneMove).toContain("5+1");
    expect(oneMove).not.toContain("6-1");
    expect(twoMoves).toContain("3+1");
  });
});

describe("countStickPlacements", () => {
  test.each([
    [1, 3 * 7],
    [2, 3 * 21],
  ])(
    "1と「−」の並びで、%i 本を動かす置き方を全部数えること",
    (moveCount, expected) => {
      // 棒は 2＋1 本、空いた場所は 5＋2 か所。
      const count = countStickPlacements(
        createMatchstickBoard("1-"),
        moveCount,
      );

      expect(count).toBe(expected);
    },
  );
});

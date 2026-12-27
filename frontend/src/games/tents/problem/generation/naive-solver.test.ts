import { createProblemSeededRandom } from "@/games/problem-seed";
import {
  playTentsNaively,
  tentsNaivePolicies,
} from "@/games/tents/problem/generation/naive-solver";
import { createTentsReadingBoard } from "@/games/tents/problem/generation/reading-board";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";

function createBoard(rows: readonly string[]) {
  return createTentsReadingBoard(parseTentsSolvedLayout(rows).board);
}

/** L1 の代表。組を読めば仮に張らずに解け、基本の読みだけでは止まる。 */
const board = createBoard([
  "ATAT...",
  "T....AT",
  "A..T...",
  "...A..T",
  "AT....A",
  ".......",
  ".AT..TA",
]);
const aids = { marksSameTree: true };

describe("playTentsNaively", () => {
  test.each(tentsNaivePolicies)(
    "%s で、同じ乱数から同じ手順で解き切ること",
    (policy) => {
      const plays = [1, 2].map(() =>
        playTentsNaively(
          board,
          policy,
          aids,
          createProblemSeededRandom("naive"),
          1_000,
        ),
      );

      expect(plays[0]?.solved).toBe(true);
      expect(plays[1]).toEqual(plays[0]);
    },
  );

  test("組の読みができれば、仮に張らずに解くこと", () => {
    const play = playTentsNaively(
      board,
      "pairing-then-guess",
      aids,
      createProblemSeededRandom("naive"),
      1_000,
    );

    expect(play).toEqual({ solved: true, guessCount: 0, undoCount: 0 });
  });

  test("仮に張る上限に達したら、解けていないとすること", () => {
    const play = playTentsNaively(
      board,
      "random",
      aids,
      createProblemSeededRandom("naive"),
      1,
    );

    expect(play).toMatchObject({ solved: false, guessCount: 1 });
  });
});

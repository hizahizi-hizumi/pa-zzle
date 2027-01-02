import { countNaturalPlayRetractions } from "@/games/peg-solitaire/problem/generation/natural-play";
import { readPegPosition } from "@/games/peg-solitaire/problem/generation/peg-position";
import { createPositionReader } from "@/games/peg-solitaire/problem/generation/position-reader";
import { decodePegSolitairePegs } from "@/games/peg-solitaire/problem/problem-pool";
import { createProblemSeededRandom } from "@/games/problem-seed";

describe("countNaturalPlayRetractions", () => {
  const cases = [
    {
      name: "読まない人が、自然な手だけで解ける",
      encodedPegs: ".../#../..###.#/...#.../.##..../.../...",
      readingDepth: 0,
      retracts: false,
    },
    {
      name: "読まない人が、目につく手が間違いになる所が何回もある",
      encodedPegs: "..#/.../...####/##.#.#./......./##./...",
      readingDepth: 0,
      retracts: true,
    },
    {
      name: "間違いの手をどれも捨てられる深さまで読む人が、その",
      encodedPegs: "..#/.../...####/##.#.#./......./##./...",
      readingDepth: 9,
      retracts: false,
    },
  ];

  test.each(cases)(
    "$name問題で、取り消すかどうかを見分けること",
    ({ encodedPegs, readingDepth, retracts }) => {
      const count = countNaturalPlayRetractions(
        createPositionReader(),
        readPegPosition(decodePegSolitairePegs(encodedPegs)),
        readingDepth,
        createProblemSeededRandom("natural-play"),
      );

      expect(count > 0).toBe(retracts);
    },
  );

  test("1つにできない並びは、解けないと知らせること", () => {
    const act = () =>
      countNaturalPlayRetractions(
        createPositionReader(),
        readPegPosition(
          decodePegSolitairePegs("#../.../......./......./......./.../..#"),
        ),
        0,
        createProblemSeededRandom("natural-play"),
      );

    expect(act).toThrow(RangeError);
  });
});

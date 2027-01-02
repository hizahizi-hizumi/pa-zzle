import { countNaturalPlayRetractions } from "@/games/peg-solitaire/problem/generation/natural-play";
import { readPegPosition } from "@/games/peg-solitaire/problem/generation/peg-position";
import { decodePegSolitairePegs } from "@/games/peg-solitaire/problem/problem-pool";
import { createProblemSeededRandom } from "@/games/problem-seed";

describe("countNaturalPlayRetractions", () => {
  const cases = [
    {
      name: "自然な手だけで解ける",
      encodedPegs: ".../#../..###.#/...#.../.##..../.../...",
      retracts: false,
    },
    {
      name: "目につく手が間違いになる所が何回もある",
      encodedPegs: "..#/.../...####/##.#.#./......./##./...",
      retracts: true,
    },
  ];

  test.each(cases)(
    "$name問題で、取り消すかどうかを見分けること",
    ({ encodedPegs, retracts }) => {
      const count = countNaturalPlayRetractions(
        readPegPosition(decodePegSolitairePegs(encodedPegs)),
        createProblemSeededRandom("natural-play"),
      );

      expect(count > 0).toBe(retracts);
    },
  );

  test("1つにできない並びは、解けないと知らせること", () => {
    const act = () =>
      countNaturalPlayRetractions(
        readPegPosition(
          decodePegSolitairePegs("#../.../......./......./......./.../..#"),
        ),
        createProblemSeededRandom("natural-play"),
      );

    expect(act).toThrow(RangeError);
  });
});

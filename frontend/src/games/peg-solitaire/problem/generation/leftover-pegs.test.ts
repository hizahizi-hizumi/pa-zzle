import { measureLeftoverGroupSize } from "@/games/peg-solitaire/problem/generation/leftover-pegs";
import { readPegPosition } from "@/games/peg-solitaire/problem/generation/peg-position";
import { decodePegSolitairePegs } from "@/games/peg-solitaire/problem/problem-pool";

describe("measureLeftoverGroupSize", () => {
  const cases = [
    ["遠くの1つが必ず残る", "##./.../......./......./......./.../..#", 1],
    [
      "3つ並んだペグの、両端のどちらかが必ず残る",
      ".../.../......./..###../......./.../...",
      2,
    ],
    [
      "どのペグも、残さずに済む跳び方がある",
      ".../.../......./##...##/......./.../...",
      null,
    ],
  ] as const;

  test.each(cases)(
    "%s並びから、最も小さい組の大きさを返すこと",
    (_, encodedPegs, expected) => {
      const size = measureLeftoverGroupSize(
        readPegPosition(decodePegSolitairePegs(encodedPegs)),
        3,
      );

      expect(size).toBe(expected);
    },
  );
});

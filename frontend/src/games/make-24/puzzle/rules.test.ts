import {
  createMake24Card,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import { createMake24Rational } from "@/games/make-24/puzzle/rational";
import { isMake24Solved } from "@/games/make-24/puzzle/rules";

describe("isMake24Solved", () => {
  const twentyFour = createMake24Card(24);
  const cases = [
    ["24の札だけが残った盤面", [null, null, twentyFour, null], true],
    [
      "24の札のほかにも札が残る盤面",
      [null, twentyFour, createMake24Card(1), null],
      false,
    ],
    [
      "24分の1の札だけが残った盤面",
      [{ ...twentyFour, value: createMake24Rational(1, 24) }, null, null, null],
      false,
    ],
    [
      "分子だけが24の札だけが残った盤面",
      [{ ...twentyFour, value: createMake24Rational(24, 5) }, null, null, null],
      false,
    ],
  ] as const satisfies readonly (readonly [string, Make24Cards, boolean])[];

  test.each(cases)("%s がクリアかを返すこと", (_, cards, expected) => {
    const solved = isMake24Solved(cards);

    expect(solved).toBe(expected);
  });
});

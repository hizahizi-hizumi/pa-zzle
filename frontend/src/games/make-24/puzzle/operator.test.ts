import { calculateMake24Operation } from "@/games/make-24/puzzle/operator";
import { createMake24Rational } from "@/games/make-24/puzzle/rational";

describe("calculateMake24Operation", () => {
  const twoThirds = createMake24Rational(2, 3);
  const five = createMake24Rational(5);
  const zero = createMake24Rational(0);

  const cases = [
    ["add", createMake24Rational(17, 3)],
    ["subtract", createMake24Rational(-13, 3)],
    ["multiply", createMake24Rational(10, 3)],
    ["divide", createMake24Rational(2, 15)],
  ] as const;

  test.each(cases)(
    "%s を、左の数・右の数の順に分数のまま計算すること",
    (operator, expected) => {
      const value = calculateMake24Operation(twoThirds, operator, five);

      expect(value).toEqual(expected);
    },
  );

  test("0で割る計算に null を返すこと", () => {
    const value = calculateMake24Operation(five, "divide", zero);

    expect(value).toBeNull();
  });

  test("0を割る計算に0を返すこと", () => {
    const value = calculateMake24Operation(zero, "divide", five);

    expect(value).toEqual(zero);
  });
});

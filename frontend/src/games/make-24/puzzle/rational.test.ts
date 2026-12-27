import {
  createMake24Rational,
  isSameMake24Rational,
} from "@/games/make-24/puzzle/rational";

describe("createMake24Rational", () => {
  const cases = [
    ["約分できる分数", 6, 8, { numerator: 3, denominator: 4 }],
    ["割り切れる分数", 24, 1, { numerator: 24, denominator: 1 }],
    ["分母がマイナスの分数", 4, -6, { numerator: -2, denominator: 3 }],
    ["分子も分母もマイナスの分数", -4, -6, { numerator: 2, denominator: 3 }],
    ["分母がマイナスの0", 0, -5, { numerator: 0, denominator: 1 }],
  ] as const;

  test.each(cases)(
    "%s を、約分して分母を正にすること",
    (_, numerator, denominator, expected) => {
      const rational = createMake24Rational(numerator, denominator);

      expect(rational).toEqual(expected);
    },
  );

  test("分母が0の分数を拒否すること", () => {
    const act = () => createMake24Rational(1, 0);

    expect(act).toThrow(RangeError);
  });
});

describe("isSameMake24Rational", () => {
  const half = createMake24Rational(1, 2);
  const cases = [
    ["約分すると同じ分数", createMake24Rational(3, 6), true],
    ["分母だけが同じ分数", createMake24Rational(3, 2), false],
    ["分子だけが同じ分数", createMake24Rational(1, 3), false],
  ] as const;

  test.each(cases)("%s が2分の1と同じかを返すこと", (_, rational, expected) => {
    const same = isSameMake24Rational(half, rational);

    expect(same).toBe(expected);
  });
});

import { createMake24Rational } from "@/games/make-24/puzzle/rational";
import { isMake24TargetValue } from "@/games/make-24/puzzle/rules";

describe("isMake24TargetValue", () => {
  test.each([
    ["24", createMake24Rational(24), true],
    ["割って24になる分数", createMake24Rational(48, 2), true],
    ["マイナス24", createMake24Rational(-24), false],
    ["24分の1", createMake24Rational(1, 24), false],
    ["分子だけが24の分数", createMake24Rational(24, 5), false],
  ])("%s が目標の24かを返すこと", (_, value, expected) => {
    const reached = isMake24TargetValue(value);

    expect(reached).toBe(expected);
  });
});

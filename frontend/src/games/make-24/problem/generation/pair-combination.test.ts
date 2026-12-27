import {
  createMake24Parts,
  listMake24CombinedParts,
  listMake24TargetExpressions,
} from "@/games/make-24/problem/generation/pair-combination";
import { formatMake24Expression } from "@/games/make-24/puzzle/expression";

describe("listMake24CombinedParts", () => {
  test("2つを選ぶ順と記号の全部を、0で割る計算を除いて返すこと", () => {
    const combined = listMake24CombinedParts(createMake24Parts([2, 0]));

    const texts = combined.map((parts) =>
      parts.map(({ expression }) => formatMake24Expression(expression)),
    );

    expect(texts).toEqual([
      ["2+0"],
      ["2−0"],
      ["2×0"],
      ["0+2"],
      ["0−2"],
      ["0×2"],
      ["0÷2"],
    ]);
  });
});

describe("listMake24TargetExpressions", () => {
  test.each([
    ["作れる組", [11, 13], ["11+13", "13+11"]],
    ["作れない組", [1, 1, 1, 1], []],
  ])("%s の、24になる式だけを返すこと", (_, numbers, expected) => {
    const texts = listMake24TargetExpressions(createMake24Parts(numbers)).map(
      formatMake24Expression,
    );

    expect(texts).toEqual(expected);
  });
});

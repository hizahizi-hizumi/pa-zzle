import {
  combineMake24Ways,
  createMake24NumberWay,
  getMake24WayKey,
  type Make24Way,
} from "@/games/make-24/problem/generation/answer-ways";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";

type Formula = number | readonly [Formula, Make24Operator, Formula];

function readWay(formula: Formula): Make24Way {
  if (typeof formula === "number") {
    return createMake24NumberWay(formula);
  }
  const [left, operator, right] = formula;
  const way = combineMake24Ways(readWay(left), operator, readWay(right));
  if (!way) {
    throw new Error("Formula must not divide by zero");
  }
  return way;
}

describe("combineMake24Ways", () => {
  const sameIdeaCases = [
    [
      "足す順番だけが違う式",
      [[7, "add", 10], "add", 5],
      [5, "add", [10, "add", 7]],
    ],
    [
      "引く数の括弧を外した式",
      [9, "subtract", [5, "subtract", 2]],
      [[9, "subtract", 5], "add", 2],
    ],
    [
      "割る数の括弧を外した式",
      [8, "divide", [2, "divide", 6]],
      [[8, "multiply", 6], "divide", 2],
    ],
    [
      "マイナスどうしを掛けた式",
      [[1, "subtract", 9], "multiply", [2, "subtract", 5]],
      [[9, "subtract", 1], "multiply", [5, "subtract", 2]],
    ],
    [
      "1を掛ける場所だけが違う式",
      [[3, "multiply", 1], "multiply", 8],
      [3, "multiply", [8, "divide", 1]],
    ],
  ] as const satisfies readonly (readonly [string, Formula, Formula])[];

  test.each(sameIdeaCases)("%s を同じ作り方とみなすこと", (_, left, right) => {
    const keys = [left, right].map((formula) =>
      getMake24WayKey(readWay(formula)),
    );

    expect(keys[0]).toBe(keys[1]);
  });

  test("数の使い方が違う式を、別の作り方とみなすこと", () => {
    const keys = [
      readWay([[5, "add", 7], "multiply", 2]),
      readWay([[5, "multiply", 2], "add", 7]),
    ].map(getMake24WayKey);

    expect(keys[0]).not.toBe(keys[1]);
  });

  test("0で割る作り方は無いこと", () => {
    const zero = readWay([5, "subtract", 5]);

    const way = combineMake24Ways(createMake24NumberWay(3), "divide", zero);

    expect(way).toBeNull();
  });
});

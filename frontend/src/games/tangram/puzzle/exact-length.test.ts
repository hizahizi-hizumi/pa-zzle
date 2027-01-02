import {
  compareLengths,
  createExactLength,
  divideLengthByRootTwo,
  multiplyLengths,
  toDecimalLength,
} from "@/games/tangram/puzzle/exact-length";

describe("compareLengths", () => {
  const cases = [
    [
      "小数では差が小さい、99 と 70√2",
      createExactLength(99, 0),
      createExactLength(0, 70),
      1,
    ],
    [
      "小数では差が小さい、140 と 99√2",
      createExactLength(140, 0),
      createExactLength(0, 99),
      -1,
    ],
    ["同じ長さ", createExactLength(3, -2), createExactLength(3, -2), 0],
    [
      "整数の部分だけが違う長さ",
      createExactLength(1, 2),
      createExactLength(2, 2),
      -1,
    ],
    [
      "√2 の部分だけが違う長さ",
      createExactLength(1, 2),
      createExactLength(1, 1),
      1,
    ],
  ] as const;

  test.each(cases)("%sを比べること", (_, first, second, expected) => {
    const compared = compareLengths(first, second);

    expect(compared).toBe(expected);
  });
});

describe("multiplyLengths", () => {
  test("√2 どうしの積を整数に直すこと", () => {
    const product = multiplyLengths(
      createExactLength(1, 2),
      createExactLength(3, -1),
    );

    expect(product).toEqual({ whole: -1, root: 5 });
  });
});

describe("divideLengthByRootTwo", () => {
  test("√2 で割った長さを、整数の組で返すこと", () => {
    const length = createExactLength(4, 3);
    const divided = divideLengthByRootTwo(length);

    expect(divided).toEqual({ whole: 3, root: 2 });
  });

  test("整数の組で表せない長さになる割り算を拒否すること", () => {
    const act = () => divideLengthByRootTwo(createExactLength(1, 0));

    expect(act).toThrow(RangeError);
  });
});

describe("toDecimalLength", () => {
  test("小数の長さを返すこと", () => {
    const length = toDecimalLength(createExactLength(1, -2));

    expect(length).toBeCloseTo(-1.828427, 6);
  });
});

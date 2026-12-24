import {
  evaluateMake24Expression,
  formatMake24Expression,
  isMake24Expression,
  listMake24ExpressionNumbers,
  type Make24Expression,
} from "@/games/make-24/puzzle/expression";
import {
  type Make24Operator,
  make24Operators,
} from "@/games/make-24/puzzle/operator";

type Fraction = readonly [numerator: bigint, denominator: bigint];

/** 実装の計算を使わず、書かれた式を左から読んで約分せずに計算する。0で割る式には null を返す。 */
function evaluateWrittenExpression(text: string): Fraction | null {
  const tokens = text.match(/\d+|[+−×÷()]/g) ?? [];
  let position = 0;

  function readOperand(): Fraction {
    const token = tokens[position++];
    if (token !== "(") {
      return [BigInt(token ?? ""), 1n];
    }
    const value = readSum();
    position += 1;
    return value;
  }

  function readProduct(): Fraction {
    let [numerator, denominator] = readOperand();
    while (tokens[position] === "×" || tokens[position] === "÷") {
      const divides = tokens[position++] === "÷";
      const [top, bottom] = readOperand();
      numerator *= divides ? bottom : top;
      denominator *= divides ? top : bottom;
    }
    return [numerator, denominator];
  }

  function readSum(): Fraction {
    let [numerator, denominator] = readProduct();
    while (tokens[position] === "+" || tokens[position] === "−") {
      const sign = tokens[position++] === "−" ? -1n : 1n;
      const [top, bottom] = readProduct();
      numerator = numerator * bottom + sign * top * denominator;
      denominator *= bottom;
    }
    return [numerator, denominator];
  }

  const [numerator, denominator] = readSum();
  return denominator === 0n ? null : [numerator, denominator];
}

function writesValueOf(text: string, expression: Make24Expression): boolean {
  const written = evaluateWrittenExpression(text);
  const value = evaluateMake24Expression(expression);
  return (
    written !== null &&
    value !== null &&
    written[0] * BigInt(value.denominator) ===
      BigInt(value.numerator) * written[1]
  );
}

/** 式を2つずつ計算して1つにする式の全部。途中で0で割る式は除く。 */
function listCombinedExpressions(
  expressions: readonly Make24Expression[],
): Make24Expression[] {
  const [expression, ...others] = expressions;
  if (expression !== undefined && others.length === 0) {
    return [expression];
  }
  return expressions.flatMap((left, leftIndex) =>
    expressions.flatMap((right, rightIndex) =>
      leftIndex === rightIndex
        ? []
        : make24Operators.flatMap((operator) => {
            const combined = toOperation(left, operator, right);
            return evaluateMake24Expression(combined) === null
              ? []
              : listCombinedExpressions([
                  ...expressions.filter(
                    (_, index) => index !== leftIndex && index !== rightIndex,
                  ),
                  combined,
                ]);
          }),
    ),
  );
}

function listExpressionsOf(numbers: readonly number[]): Make24Expression[] {
  return listCombinedExpressions(
    numbers.map((value) => ({ kind: "number", value })),
  );
}

function listTextsWithoutOneParenthesisPair(text: string): string[] {
  return Array.from(text).flatMap((character, start) => {
    if (character !== "(") {
      return [];
    }
    let depth = 0;
    let end = start;
    do {
      depth += text[end] === "(" ? 1 : text[end] === ")" ? -1 : 0;
      end += 1;
    } while (depth > 0);
    return [
      text.slice(0, start) + text.slice(start + 1, end - 1) + text.slice(end),
    ];
  });
}

function toOperation(
  left: Make24Expression | number,
  operator: Make24Operator,
  right: Make24Expression | number,
): Make24Expression {
  function toExpression(operand: Make24Expression | number): Make24Expression {
    return typeof operand === "number"
      ? { kind: "number", value: operand }
      : operand;
  }
  return {
    kind: "operation",
    left: toExpression(left),
    operator,
    right: toExpression(right),
  };
}

describe("formatMake24Expression", () => {
  const cases = [
    [
      "(9−5)×2×3",
      toOperation(
        toOperation(9, "subtract", 5),
        "multiply",
        toOperation(2, "multiply", 3),
      ),
    ],
    ["8+9−5", toOperation(8, "add", toOperation(9, "subtract", 5))],
    ["8−(9−5)", toOperation(8, "subtract", toOperation(9, "subtract", 5))],
    ["8×9÷4", toOperation(8, "multiply", toOperation(9, "divide", 4))],
    [
      "8÷(3−8÷3)",
      toOperation(
        8,
        "divide",
        toOperation(3, "subtract", toOperation(8, "divide", 3)),
      ),
    ],
  ] as const;

  test.each(cases)("%s と書くこと", (expected, expression) => {
    const text = formatMake24Expression(expression);

    expect(text).toBe(expected);
  });

  describe("4つの数を合わせるすべての作り方の場合", () => {
    // 0・マイナス・分数・0での割り算が途中に出る組。
    const expressionsThroughZero = listExpressionsOf([1, 5, 5, 13]);
    // 括弧を外した式の値が偶然に一致しないよう、大きな素数にする。
    const expressionsOfPrimes = listExpressionsOf([101, 211, 307, 401]);

    test("書いた式を読んで計算した値が、式の値と一致すること", () => {
      const mismatched = [
        ...expressionsThroughZero,
        ...expressionsOfPrimes,
      ].filter(
        (expression) =>
          !writesValueOf(formatMake24Expression(expression), expression),
      );

      expect(mismatched).toEqual([]);
    });

    test("どの括弧も、外すと値が変わること", () => {
      const redundant = expressionsOfPrimes.filter((expression) =>
        listTextsWithoutOneParenthesisPair(
          formatMake24Expression(expression),
        ).some((text) => writesValueOf(text, expression)),
      );

      expect(redundant).toEqual([]);
    });
  });
});

const fractionExpression = toOperation(
  6,
  "divide",
  toOperation(1, "subtract", toOperation(3, "divide", 4)),
);

const zeroDivisionExpression = toOperation(
  6,
  "divide",
  toOperation(4, "subtract", 4),
);

describe("evaluateMake24Expression", () => {
  const cases = [
    ["分数を通る", fractionExpression, { numerator: 24, denominator: 1 }],
    ["0で割る", zeroDivisionExpression, null],
  ] as const;

  test.each(cases)("%s式の値を求めること", (_, expression, expected) => {
    const value = evaluateMake24Expression(expression);

    expect(value).toEqual(expected);
  });
});

describe("listMake24ExpressionNumbers", () => {
  test("式に使った数を、書いた順に並べること", () => {
    const numbers = listMake24ExpressionNumbers(fractionExpression);

    expect(numbers).toEqual([6, 1, 3, 4]);
  });
});

describe("isMake24Expression", () => {
  const cases = [
    ["式", fractionExpression, true],
    ["0以下の数", { kind: "number", value: 0 }, false],
    ["知らない記号", { ...fractionExpression, operator: "power" }, false],
    ["片側の無い計算", { ...fractionExpression, right: undefined }, false],
    ["文字列", "6÷(1−3÷4)", false],
  ] as const;

  test.each(cases)(
    "%sかを、式として読めるかで判定すること",
    (_, value, expected) => {
      const result = isMake24Expression(value);

      expect(result).toBe(expected);
    },
  );
});

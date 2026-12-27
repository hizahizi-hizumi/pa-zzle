import {
  createMake24Rational,
  type Make24Rational,
} from "@/games/make-24/puzzle/rational";

export const make24Operators = [
  "add",
  "subtract",
  "multiply",
  "divide",
] as const;

export type Make24Operator = (typeof make24Operators)[number];

export const make24OperatorSymbols = {
  add: "+",
  subtract: "−",
  multiply: "×",
  divide: "÷",
} as const satisfies Record<Make24Operator, string>;

/** 0で割るときは、値が無いので `null` を返す。 */
export function calculateMake24Operation(
  left: Make24Rational,
  operator: Make24Operator,
  right: Make24Rational,
): Make24Rational | null {
  switch (operator) {
    case "add":
      return createMake24Rational(
        left.numerator * right.denominator + right.numerator * left.denominator,
        left.denominator * right.denominator,
      );
    case "subtract":
      return createMake24Rational(
        left.numerator * right.denominator - right.numerator * left.denominator,
        left.denominator * right.denominator,
      );
    case "multiply":
      return createMake24Rational(
        left.numerator * right.numerator,
        left.denominator * right.denominator,
      );
    case "divide":
      return right.numerator === 0
        ? null
        : createMake24Rational(
            left.numerator * right.denominator,
            left.denominator * right.numerator,
          );
  }
}

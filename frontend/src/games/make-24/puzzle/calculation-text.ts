import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import {
  calculateMake24Operation,
  type Make24Operator,
  make24OperatorSymbols,
} from "@/games/make-24/puzzle/operator";
import type { Make24Rational } from "@/games/make-24/puzzle/rational";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";

/** 説明の文に書く、1手の式と答え。0で割る手は、答えが `null` になる。 */
export type Make24CalculationText = {
  operation: string;
  result: string | null;
};

function formatValue({ numerator, denominator }: Make24Rational): string {
  const magnitude = Math.abs(numerator);
  return [
    numerator < 0 ? make24OperatorSymbols.subtract : "",
    denominator === 1 ? magnitude : `${magnitude}/${denominator}`,
  ].join("");
}

function formatRightValue(
  value: Make24Rational,
  operator: Make24Operator,
): string {
  const formatted = formatValue(value);
  const ambiguous =
    value.numerator < 0 || (operator === "divide" && value.denominator !== 1);
  return ambiguous ? `(${formatted})` : formatted;
}

/** 札の無い場所を使う手は、式にならないので `null` を返す。 */
export function describeMake24Calculation(
  cards: Make24Cards,
  { firstIndex, operator, secondIndex }: Make24Combination,
): Make24CalculationText | null {
  const first = cards[firstIndex];
  const second = cards[secondIndex];
  if (!first || !second) {
    return null;
  }
  const value = calculateMake24Operation(first.value, operator, second.value);
  return {
    operation: [
      formatValue(first.value),
      make24OperatorSymbols[operator],
      formatRightValue(second.value, operator),
    ].join(""),
    result: value && formatValue(value),
  };
}

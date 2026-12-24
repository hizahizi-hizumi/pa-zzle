import type { Make24Card } from "@/games/make-24/puzzle/cards";
import { formatMake24Expression } from "@/games/make-24/puzzle/expression";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import type { Make24Rational } from "@/games/make-24/puzzle/rational";

export const make24OperatorNames = {
  add: "足す",
  subtract: "引く",
  multiply: "掛ける",
  divide: "割る",
} as const satisfies Record<Make24Operator, string>;

function formatRationalName({
  numerator,
  denominator,
}: Make24Rational): string {
  const sign = numerator < 0 ? "マイナス" : "";
  const magnitude = Math.abs(numerator);
  return denominator === 1
    ? `${sign}${magnitude}`
    : `${sign}${denominator}分の${magnitude}`;
}

export function formatMake24CardName({
  value,
  expression,
}: Make24Card): string {
  const valueName = formatRationalName(value);
  return expression.kind === "number"
    ? valueName
    : `${valueName}、${formatMake24Expression(expression)}`;
}

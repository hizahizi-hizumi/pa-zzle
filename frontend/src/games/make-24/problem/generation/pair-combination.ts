import type { Make24Expression } from "@/games/make-24/puzzle/expression";
import {
  calculateMake24Operation,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import {
  createMake24Rational,
  type Make24Rational,
} from "@/games/make-24/puzzle/rational";
import { isMake24TargetValue } from "@/games/make-24/puzzle/rules";

/** まだ1つにまとめていない数か、まとめてできた数と、その式。 */
export type Make24Part = {
  value: Make24Rational;
  expression: Make24Expression;
};

export function createMake24Parts(numbers: readonly number[]): Make24Part[] {
  return numbers.map((value) => ({
    value: createMake24Rational(value),
    expression: { kind: "number", value },
  }));
}

/** 2つを選んで1つにまとめた後の並びの全部。0で割る計算は除く。 */
export function listMake24CombinedParts(
  parts: readonly Make24Part[],
): Make24Part[][] {
  return parts.flatMap((first, firstIndex) =>
    parts.flatMap((second, secondIndex) => {
      if (firstIndex === secondIndex) {
        return [];
      }
      const others = parts.filter(
        (_, index) => index !== firstIndex && index !== secondIndex,
      );
      return make24Operators.flatMap((operator) => {
        const value = calculateMake24Operation(
          first.value,
          operator,
          second.value,
        );
        const expression: Make24Expression = {
          kind: "operation",
          left: first.expression,
          operator,
          right: second.expression,
        };
        return value === null ? [] : [[...others, { value, expression }]];
      });
    }),
  );
}

/** 全部を1つにまとめて24になる式。同じ形の式は、まとめた順ごとに重ねて返す。 */
export function listMake24TargetExpressions(
  parts: readonly Make24Part[],
): Make24Expression[] {
  const [part, ...others] = parts;
  if (part !== undefined && others.length === 0) {
    return isMake24TargetValue(part.value) ? [part.expression] : [];
  }
  return listMake24CombinedParts(parts).flatMap(listMake24TargetExpressions);
}

import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import {
  calculateMake24Operation,
  type Make24Operator,
} from "@/games/make-24/puzzle/operator";

/** 2枚の札を、先に選んだ札・記号・後に選んだ札の順に計算する1手。 */
export type Make24Combination = {
  firstIndex: number;
  operator: Make24Operator;
  secondIndex: number;
};

export type Make24CombinationResult =
  | { status: "combined"; cards: Make24Cards }
  | { status: "division-by-zero" }
  | { status: "ignored" };

/** できた札は、後に選んだ札の場所に置く。 */
export function combineMake24Cards(
  cards: Make24Cards,
  { firstIndex, operator, secondIndex }: Make24Combination,
): Make24CombinationResult {
  const first = cards[firstIndex];
  const second = cards[secondIndex];
  if (!first || !second || firstIndex === secondIndex) {
    return { status: "ignored" };
  }

  const value = calculateMake24Operation(first.value, operator, second.value);
  if (value === null) {
    return { status: "division-by-zero" };
  }

  const next = [...cards];
  next[firstIndex] = null;
  next[secondIndex] = {
    value,
    expression: {
      kind: "operation",
      left: first.expression,
      operator,
      right: second.expression,
    },
  };
  return { status: "combined", cards: next };
}

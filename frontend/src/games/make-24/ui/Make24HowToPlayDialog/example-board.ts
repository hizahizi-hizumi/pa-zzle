import type { HowToPlayVerdictLabels } from "@/components/HowToPlayVerdict";
import type { Make24Selection } from "@/games/make-24/play/press";
import {
  listRemainingMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  calculateMake24Operation,
  type Make24Operator,
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import type { Make24Rational } from "@/games/make-24/puzzle/rational";
import {
  isLastMake24CardLeft,
  isMake24Solved,
  isMake24TargetValue,
  MAKE_24_TARGET,
} from "@/games/make-24/puzzle/rules";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import type { Make24KeyTarget } from "@/games/make-24/ui/board/keyboard-input";
import type { Make24HowToPlayExample } from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";

const DIVISION_BY_ZERO_REASON = "0では割れない";

export type Make24ExampleJudgement = {
  verdict: "allowed" | "disallowed" | "incomplete";
  labels: HowToPlayVerdictLabels;
  /** 例が教えることのほかに、試した手が成り立たなかったわけ。 */
  reason?: string;
  ruleReason?: string;
};

const targetLabels = {
  allowed: `${MAKE_24_TARGET}ができた`,
  disallowed: `${MAKE_24_TARGET}ではない`,
} as const satisfies HowToPlayVerdictLabels;

function isSameCombination(
  left: Make24Combination,
  right: Make24Combination,
): boolean {
  return (
    left.firstIndex === right.firstIndex &&
    left.operator === right.operator &&
    left.secondIndex === right.secondIndex
  );
}

/** 例が見せる手の続きで、次に押す所。見せる手から外れたときと、手を終えたときは `null` を返す。 */
export function findMake24ExampleHint(
  { moves }: Make24HowToPlayExample,
  performed: readonly Make24Combination[],
  selection: Make24Selection | null,
): Make24KeyTarget | null {
  const next = moves[performed.length];
  const onTrack = performed.every((combination, index) => {
    const move = moves[index];
    return move !== undefined && isSameCombination(combination, move);
  });
  if (next === undefined || !onTrack) {
    return null;
  }
  if (selection?.cardIndex === next.firstIndex) {
    return selection.operator === next.operator
      ? { kind: "card", index: next.secondIndex }
      : { kind: "operator", index: make24Operators.indexOf(next.operator) };
  }
  // 別の数と記号を選んだまま数を押すと、見せる手と違う計算になる。
  return selection?.operator ? null : { kind: "card", index: next.firstIndex };
}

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

function judgeEquation(
  { cards, moves }: Make24HowToPlayExample,
  performed: readonly Make24Combination[],
): Make24ExampleJudgement {
  const [move = moves[0]] = performed;
  const first = move && cards[move.firstIndex];
  const second = move && cards[move.secondIndex];
  if (!move || !first || !second) {
    throw new RangeError("Make 24 how-to-play example has no move to judge");
  }
  const { operator } = move;
  const operation = [
    formatValue(first.value),
    make24OperatorSymbols[operator],
    formatRightValue(second.value, operator),
  ].join("");
  const value = calculateMake24Operation(first.value, operator, second.value);
  if (value === null) {
    return {
      verdict: "disallowed",
      labels: { allowed: operation, disallowed: operation },
      ruleReason: DIVISION_BY_ZERO_REASON,
    };
  }
  const equation = `${operation} = ${formatValue(value)}`;
  const labels = { allowed: equation, disallowed: equation };
  return isMake24TargetValue(value)
    ? { verdict: "allowed", labels }
    : {
        verdict: "disallowed",
        labels,
        ruleReason: `${MAKE_24_TARGET}にならない`,
      };
}

function judgeTarget(
  cards: Make24Cards,
  dividedByZero: boolean,
): Make24ExampleJudgement {
  if (isMake24Solved(cards)) {
    return { verdict: "allowed", labels: targetLabels };
  }
  if (isLastMake24CardLeft(cards)) {
    return { verdict: "disallowed", labels: targetLabels };
  }
  return {
    verdict: "incomplete",
    labels: targetLabels,
    reason: dividedByZero ? DIVISION_BY_ZERO_REASON : undefined,
    ruleReason: `まだ数が${listRemainingMake24Cards(cards).length}つ残っている`,
  };
}

/** 触る前は例が見せる手が24になるかを、手を打った後はその手の結果を答える。 */
export function judgeMake24Example(
  example: Make24HowToPlayExample,
  {
    cards,
    performed,
    dividedByZero,
  }: {
    cards: Make24Cards;
    performed: readonly Make24Combination[];
    /** 0で割る手が弾かれたままか。 */
    dividedByZero: boolean;
  },
): Make24ExampleJudgement | null {
  switch (example.caption) {
    case undefined:
      return null;
    case "target":
      return judgeTarget(cards, dividedByZero);
    case "equation":
      return judgeEquation(example, performed);
  }
}

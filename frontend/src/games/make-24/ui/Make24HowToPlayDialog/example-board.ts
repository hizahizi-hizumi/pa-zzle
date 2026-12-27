import type { HowToPlayVerdictLabels } from "@/components/HowToPlayVerdict";
import {
  evaluateMake24Expression,
  type Make24Expression,
} from "@/games/make-24/puzzle/expression";
import {
  listUsedMake24CardIndexes,
  type Make24Formula,
  type Make24FormulaEdit,
  readsSameMake24FormulaTokens,
} from "@/games/make-24/puzzle/formula";
import {
  evaluateMake24Formula,
  reachesMake24Target,
} from "@/games/make-24/puzzle/formula-reading";
import {
  type Make24Operator,
  make24OperatorSymbols,
} from "@/games/make-24/puzzle/operator";
import {
  formatMake24Rational,
  type Make24Rational,
} from "@/games/make-24/puzzle/rational";
import {
  isMake24TargetValue,
  MAKE_24_CARD_COUNT,
  MAKE_24_TARGET,
} from "@/games/make-24/puzzle/rules";
import { findNextMake24FormulaEdit } from "@/games/make-24/tutorial/formula-guide";
import type {
  Make24ExampleCaption,
  Make24HowToPlayExample,
} from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";

type Make24ExampleJudgement = {
  verdict: "allowed" | "disallowed" | "incomplete";
  labels: HowToPlayVerdictLabels;
  /** 例が教えることのほかに、式が成り立たなかったわけ。 */
  reason?: string;
  ruleReason?: string;
};

const DIVISION_BY_ZERO_REASON = "0で割っている";
const UNREADABLE_REASON = "式にならない所がある";
const UNCLOSED_REASON = "かっこを閉じる所がまだ";

const targetLabels = {
  allowed: `${MAKE_24_TARGET}ができた`,
  disallowed: `${MAKE_24_TARGET}ではない`,
} as const satisfies HowToPlayVerdictLabels;
const unansweredLabels = {
  ...targetLabels,
  disallowed: "答えが出ない",
} as const satisfies HowToPlayVerdictLabels;

export function isMake24ExampleSolved(formula: Make24Formula): boolean {
  return reachesMake24Target(evaluateMake24Formula(formula));
}

/** 目指す式に届いていれば、次に目指す式の番号へ進める。 */
export function advanceMake24ExampleGoal(
  { goals }: Make24HowToPlayExample,
  goalIndex: number,
  { tokens }: Make24Formula,
): number {
  const goal = goals[goalIndex];
  return goal && readsSameMake24FormulaTokens(tokens, goal)
    ? goalIndex + 1
    : goalIndex;
}

/** 例が見せる手の続きで、次に押す所。見せる手を終えたか、24ができたら `null` を返す。 */
export function findMake24ExampleHint(
  { goals }: Make24HowToPlayExample,
  goalIndex: number,
  formula: Make24Formula,
): Make24FormulaEdit | null {
  const goal = goals[goalIndex];
  return goal && !isMake24ExampleSolved(formula)
    ? findNextMake24FormulaEdit(formula, goal)
    : null;
}

/** 記号の右に続く数。記号や分数の線と続いて読まれないよう、マイナスの数と、割る分数をかっこで囲む。 */
function formatRightValue(
  operator: Make24Operator,
  value: Make24Rational,
): string {
  const text = formatMake24Rational(value);
  return value.numerator < 0 ||
    (operator === "divide" && value.denominator !== 1)
    ? `(${text})`
    : text;
}

/** 式の中で最後にする計算を、できた数で書いたもの。 */
function describeLastCalculation(
  expression: Make24Expression,
  value: Make24Rational,
): string | undefined {
  if (expression.kind === "number") {
    return undefined;
  }
  const { operator } = expression;
  const left = evaluateMake24Expression(expression.left);
  const right = evaluateMake24Expression(expression.right);
  return left && right
    ? `${formatMake24Rational(left)}${make24OperatorSymbols[operator]}${formatRightValue(operator, right)} = ${formatMake24Rational(value)}`
    : undefined;
}

export function judgeMake24Example(
  caption: Make24ExampleCaption,
  formula: Make24Formula,
): Make24ExampleJudgement {
  const evaluation = evaluateMake24Formula(formula);
  switch (evaluation.status) {
    case "incomplete": {
      const usedCount = listUsedMake24CardIndexes(formula.tokens).length;
      return {
        verdict: "incomplete",
        labels: targetLabels,
        ruleReason: `まだ数が${MAKE_24_CARD_COUNT - usedCount}つ残っている`,
      };
    }
    case "awaiting-close":
      return {
        verdict: "incomplete",
        labels: targetLabels,
        ruleReason: UNCLOSED_REASON,
      };
    case "malformed":
      return {
        verdict: "incomplete",
        labels: targetLabels,
        reason: UNREADABLE_REASON,
      };
    case "division-by-zero":
      return {
        verdict: "disallowed",
        labels: unansweredLabels,
        [caption === "zero-division" ? "ruleReason" : "reason"]:
          DIVISION_BY_ZERO_REASON,
      };
    case "valued": {
      const { value, expression } = evaluation;
      return {
        verdict: isMake24TargetValue(value) ? "allowed" : "disallowed",
        labels: targetLabels,
        ruleReason:
          caption === "target"
            ? undefined
            : describeLastCalculation(expression, value),
      };
    }
  }
}

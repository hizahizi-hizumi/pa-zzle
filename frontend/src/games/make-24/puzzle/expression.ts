import { isPositiveInteger, isRecordObject } from "@pa-zzle/shared/type-guards";
import {
  calculateMake24Operation,
  type Make24Operator,
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import {
  createMake24Rational,
  type Make24Rational,
} from "@/games/make-24/puzzle/rational";

export type Make24Expression =
  | { kind: "number"; value: number }
  | {
      kind: "operation";
      left: Make24Expression;
      operator: Make24Operator;
      right: Make24Expression;
    };

export function isMake24Expression(value: unknown): value is Make24Expression {
  if (!isRecordObject(value)) {
    return false;
  }
  if (value.kind === "number") {
    return isPositiveInteger(value.value);
  }
  return (
    value.kind === "operation" &&
    make24Operators.some((operator) => operator === value.operator) &&
    isMake24Expression(value.left) &&
    isMake24Expression(value.right)
  );
}

export function listMake24ExpressionNumbers(
  expression: Make24Expression,
): number[] {
  return expression.kind === "number"
    ? [expression.value]
    : [
        ...listMake24ExpressionNumbers(expression.left),
        ...listMake24ExpressionNumbers(expression.right),
      ];
}

/** 途中で0で割る式は、値が無いので `null` を返す。 */
export function evaluateMake24Expression(
  expression: Make24Expression,
): Make24Rational | null {
  if (expression.kind === "number") {
    return createMake24Rational(expression.value);
  }
  const left = evaluateMake24Expression(expression.left);
  const right = evaluateMake24Expression(expression.right);
  return left && right
    ? calculateMake24Operation(left, expression.operator, right)
    : null;
}

function isAdditive(operator: Make24Operator): boolean {
  return operator === "add" || operator === "subtract";
}

function needsLeftParentheses(
  left: Make24Expression,
  operator: Make24Operator,
): boolean {
  return (
    left.kind === "operation" &&
    isAdditive(left.operator) &&
    !isAdditive(operator)
  );
}

/** 同じ強さの記号が右に続くときは、引く・割るの右だけ、括弧を外すと値が変わる。 */
function needsRightParentheses(
  operator: Make24Operator,
  right: Make24Expression,
): boolean {
  if (right.kind === "number") {
    return false;
  }
  if (isAdditive(right.operator)) {
    return operator !== "add";
  }
  return operator === "divide";
}

function formatOperand(
  expression: Make24Expression,
  parenthesized: boolean,
): string {
  const formatted = formatMake24Expression(expression);
  return parenthesized ? `(${formatted})` : formatted;
}

/** 外すと値が変わる括弧だけを付けて書く。 */
export function formatMake24Expression(expression: Make24Expression): string {
  if (expression.kind === "number") {
    return String(expression.value);
  }
  const { left, operator, right } = expression;
  return [
    formatOperand(left, needsLeftParentheses(left, operator)),
    make24OperatorSymbols[operator],
    formatOperand(right, needsRightParentheses(operator, right)),
  ].join("");
}

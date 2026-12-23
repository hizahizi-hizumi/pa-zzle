import {
  type Make24Operator,
  make24OperatorSymbols,
} from "@/games/make-24/puzzle/operator";

export type Make24Expression =
  | { kind: "number"; value: number }
  | {
      kind: "operation";
      left: Make24Expression;
      operator: Make24Operator;
      right: Make24Expression;
    };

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

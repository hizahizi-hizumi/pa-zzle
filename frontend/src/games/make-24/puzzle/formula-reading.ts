import {
  evaluateMake24Expression,
  type Make24Expression,
} from "@/games/make-24/puzzle/expression";
import {
  countMake24FormulaTokens,
  endsOperand,
  listUsedMake24CardIndexes,
  MAX_MAKE_24_FORMULA_OPERATOR_COUNT,
  type Make24Formula,
  type Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import type { Make24Rational } from "@/games/make-24/puzzle/rational";
import {
  isMake24TargetValue,
  MAKE_24_CARD_COUNT,
} from "@/games/make-24/puzzle/rules";

export type Make24FormulaFlawReason =
  | "unmatched-parenthesis"
  | "missing-operator"
  | "extra-operator";

/** 式として読めない所。 */
export type Make24FormulaFlaw = {
  reason: Make24FormulaFlawReason;
  tokenIndexes: readonly number[];
};

export type Make24FormulaEvaluation =
  | { status: "incomplete" }
  | {
      /** 4つの数はそろったが、入れた「(」を閉じる所をまだ選んでいる。 */
      status: "awaiting-close";
      openTokenIndexes: readonly number[];
    }
  | { status: "malformed"; flaw: Make24FormulaFlaw }
  | {
      status: "division-by-zero";
      expression: Make24Expression;
      /** 0になる、割る数の所。 */
      divisorTokenIndexes: readonly number[];
    }
  | {
      status: "valued";
      value: Make24Rational;
      expression: Make24Expression;
    };

const operatorPrecedences: readonly (readonly Make24Operator[])[] = [
  ["add", "subtract"],
  ["multiply", "divide"],
];

type Reading = {
  expression: Make24Expression;
  /** 0になる、最初の割る数の所。0で割らなければ空にする。 */
  zeroDivisorIndexes: readonly number[];
};

/** 掛け算・割り算を先に、同じ強さの記号は左から読む。式の形が整っていなければ `null` を返す。 */
function readMake24FormulaTokens(
  tokens: readonly Make24FormulaToken[],
): Reading | null {
  let position = 0;
  let zeroDivisorIndexes: readonly number[] = [];

  function readOperand(): Make24Expression | null {
    const token = tokens[position++];
    if (token?.kind === "number") {
      return { kind: "number", value: token.value };
    }
    if (token?.kind !== "open") {
      return null;
    }
    const inner = readOperations(0);
    return tokens[position++]?.kind === "close" ? inner : null;
  }

  function readOperations(precedence: number): Make24Expression | null {
    const operators = operatorPrecedences[precedence];
    if (operators === undefined) {
      return readOperand();
    }
    let left = readOperations(precedence + 1);
    while (left !== null) {
      const token = tokens[position];
      if (token?.kind !== "operator" || !operators.includes(token.operator)) {
        return left;
      }
      position += 1;
      const rightStart = position;
      const right = readOperations(precedence + 1);
      if (
        right &&
        token.operator === "divide" &&
        zeroDivisorIndexes.length === 0 &&
        evaluateMake24Expression(right)?.numerator === 0
      ) {
        zeroDivisorIndexes = Array.from(
          { length: position - rightStart },
          (_, index) => rightStart + index,
        );
      }
      left = right && {
        kind: "operation",
        left,
        operator: token.operator,
        right,
      };
    }
    return null;
  }

  const expression = readOperations(0);
  return expression && position === tokens.length
    ? { expression, zeroDivisorIndexes }
    : null;
}

type WrittenFormula = Pick<Make24Formula, "tokens" | "awaitsClose">;

function listUnclosedOpenIndexes(
  tokens: readonly Make24FormulaToken[],
): number[] {
  const unclosed: number[] = [];
  for (const [index, token] of tokens.entries()) {
    if (token.kind === "open") {
      unclosed.push(index);
    } else if (token.kind === "close") {
      unclosed.pop();
    }
  }
  return unclosed;
}

function hasAllNumbers(tokens: readonly Make24FormulaToken[]): boolean {
  return listUsedMake24CardIndexes(tokens).length === MAKE_24_CARD_COUNT;
}

/** 読める式で、末尾に足せば形が整う閉じかっこの数。足しても整わない式では0。 */
export function countMissingMake24FormulaCloses(
  formula: WrittenFormula,
): number {
  const { tokens, awaitsClose } = formula;
  const missing = listUnclosedOpenIndexes(tokens).length;
  return missing > 0 &&
    !awaitsClose &&
    hasAllNumbers(tokens) &&
    readMake24FormulaTokens(closeTokens(tokens, missing)) !== null
    ? missing
    : 0;
}

function closeTokens(
  tokens: readonly Make24FormulaToken[],
  closeCount: number,
): Make24FormulaToken[] {
  return [
    ...tokens,
    ...Array.from({ length: closeCount }, () => ({ kind: "close" as const })),
  ];
}

function isOperandStart(token: Make24FormulaToken | undefined): boolean {
  return token?.kind === "number" || token?.kind === "open";
}

function listFlaws(tokens: readonly Make24FormulaToken[]): Make24FormulaFlaw[] {
  const flaws: Make24FormulaFlaw[] = [];
  let openCount = 0;
  for (const [index, token] of tokens.entries()) {
    const previous = tokens[index - 1];
    const next = tokens[index + 1];
    if (endsOperand(previous) && isOperandStart(token)) {
      flaws.push({
        reason: "missing-operator",
        tokenIndexes: [index - 1, index],
      });
    }
    if (
      token.kind === "operator" &&
      !(endsOperand(previous) && isOperandStart(next))
    ) {
      flaws.push({ reason: "extra-operator", tokenIndexes: [index] });
    }
    if (token.kind === "open") {
      openCount += 1;
      if (next === undefined) {
        flaws.push({ reason: "unmatched-parenthesis", tokenIndexes: [index] });
      }
    }
    if (token.kind === "close") {
      if (openCount === 0) {
        flaws.push({ reason: "unmatched-parenthesis", tokenIndexes: [index] });
      } else {
        openCount -= 1;
      }
      if (previous?.kind === "open") {
        flaws.push({
          reason: "unmatched-parenthesis",
          tokenIndexes: [index - 1, index],
        });
      }
    }
  }
  return flaws;
}

/**
 * 数がそろっているのに式として読めない理由を、左から見て最初に当たるものに絞り、同じ理由の所をまとめて返す。
 * 記号をもう入れられない式では、足りない所より先に、余っている物を返す。
 */
function findFlaw(tokens: readonly Make24FormulaToken[]): Make24FormulaFlaw {
  const flaws = listFlaws(tokens);
  const canAddOperator =
    countMake24FormulaTokens(tokens, "operator") <
    MAX_MAKE_24_FORMULA_OPERATOR_COUNT;
  const firstFlaw =
    flaws.find(
      ({ reason }) => canAddOperator || reason !== "missing-operator",
    ) ?? flaws[0];
  const reason = firstFlaw?.reason ?? "unmatched-parenthesis";
  return {
    reason,
    tokenIndexes: [
      ...new Set(
        flaws
          .filter((flaw) => flaw.reason === reason)
          .flatMap((flaw) => flaw.tokenIndexes),
      ),
    ],
  };
}

export function evaluateMake24Formula(
  formula: WrittenFormula,
): Make24FormulaEvaluation {
  const { tokens, awaitsClose } = formula;
  if (!hasAllNumbers(tokens)) {
    return { status: "incomplete" };
  }
  const openTokenIndexes = listUnclosedOpenIndexes(tokens);
  if (awaitsClose && openTokenIndexes.length > 0) {
    return { status: "awaiting-close", openTokenIndexes };
  }
  const reading = readMake24FormulaTokens(
    closeTokens(tokens, countMissingMake24FormulaCloses(formula)),
  );
  if (reading === null) {
    return { status: "malformed", flaw: findFlaw(tokens) };
  }
  const { expression, zeroDivisorIndexes } = reading;
  const value = evaluateMake24Expression(expression);
  return value === null
    ? {
        status: "division-by-zero",
        expression,
        divisorTokenIndexes: zeroDivisorIndexes,
      }
    : { status: "valued", value, expression };
}

/** 式を計算した答えが24か。 */
export function reachesMake24Target(
  evaluation: Make24FormulaEvaluation,
): boolean {
  return (
    evaluation.status === "valued" && isMake24TargetValue(evaluation.value)
  );
}

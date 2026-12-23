import { MAKE_24_CARD_COUNT } from "@/games/make-24/puzzle/cards";
import {
  evaluateMake24Expression,
  type Make24Expression,
} from "@/games/make-24/puzzle/expression";
import {
  countMake24FormulaTokens,
  listUsedMake24CardIndexes,
  type Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import type { Make24Rational } from "@/games/make-24/puzzle/rational";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";

export type Make24FormulaTree =
  | { kind: "number"; cardIndex: number; value: number }
  | {
      kind: "operation";
      left: Make24FormulaTree;
      operator: Make24Operator;
      right: Make24FormulaTree;
    };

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
  | { status: "malformed"; flaw: Make24FormulaFlaw }
  | { status: "division-by-zero" }
  | { status: "valued"; value: Make24Rational; tree: Make24FormulaTree };

const operatorPrecedences: readonly (readonly Make24Operator[])[] = [
  ["add", "subtract"],
  ["multiply", "divide"],
];

/** 掛け算・割り算を先に、同じ強さの記号は左から読む。式の形が整っていなければ `null` を返す。 */
export function readMake24FormulaTokens(
  tokens: readonly Make24FormulaToken[],
): Make24FormulaTree | null {
  let position = 0;

  function readOperand(): Make24FormulaTree | null {
    const token = tokens[position++];
    if (token?.kind === "number") {
      return token;
    }
    if (token?.kind !== "open") {
      return null;
    }
    const inner = readOperations(0);
    return tokens[position++]?.kind === "close" ? inner : null;
  }

  function readOperations(precedence: number): Make24FormulaTree | null {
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
      const right = readOperations(precedence + 1);
      left = right && {
        kind: "operation",
        left,
        operator: token.operator,
        right,
      };
    }
    return null;
  }

  const tree = readOperations(0);
  return position === tokens.length ? tree : null;
}

/** 4つの数がそろった式で、末尾に足せば形が整う閉じかっこの数。足しても整わない式では0。 */
export function countMissingMake24FormulaCloses(
  tokens: readonly Make24FormulaToken[],
): number {
  const missing =
    countMake24FormulaTokens(tokens, "open") -
    countMake24FormulaTokens(tokens, "close");
  return missing > 0 &&
    listUsedMake24CardIndexes(tokens).length === MAKE_24_CARD_COUNT &&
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

export function convertMake24FormulaTreeToExpression(
  tree: Make24FormulaTree,
): Make24Expression {
  return tree.kind === "number"
    ? { kind: "number", value: tree.value }
    : {
        kind: "operation",
        left: convertMake24FormulaTreeToExpression(tree.left),
        operator: tree.operator,
        right: convertMake24FormulaTreeToExpression(tree.right),
      };
}

function isOperandStart(token: Make24FormulaToken | undefined): boolean {
  return token?.kind === "number" || token?.kind === "open";
}

function isOperandEnd(token: Make24FormulaToken | undefined): boolean {
  return token?.kind === "number" || token?.kind === "close";
}

function listFlaws(tokens: readonly Make24FormulaToken[]): Make24FormulaFlaw[] {
  const flaws: Make24FormulaFlaw[] = [];
  let openCount = 0;
  for (const [index, token] of tokens.entries()) {
    const previous = tokens[index - 1];
    const next = tokens[index + 1];
    if (isOperandEnd(previous) && isOperandStart(token)) {
      flaws.push({
        reason: "missing-operator",
        tokenIndexes: [index - 1, index],
      });
    }
    if (
      token.kind === "operator" &&
      !(isOperandEnd(previous) && isOperandStart(next))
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

/** 数がそろっているのに式として読めない理由を、左から見て最初に当たるものに絞り、同じ理由の所をまとめて返す。 */
function findFlaw(tokens: readonly Make24FormulaToken[]): Make24FormulaFlaw {
  const flaws = listFlaws(tokens);
  const reason = flaws[0]?.reason ?? "unmatched-parenthesis";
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
  tokens: readonly Make24FormulaToken[],
): Make24FormulaEvaluation {
  if (listUsedMake24CardIndexes(tokens).length !== MAKE_24_CARD_COUNT) {
    return { status: "incomplete" };
  }
  const tree = readMake24FormulaTokens(
    closeTokens(tokens, countMissingMake24FormulaCloses(tokens)),
  );
  if (tree === null) {
    return { status: "malformed", flaw: findFlaw(tokens) };
  }
  const value = evaluateMake24Expression(
    convertMake24FormulaTreeToExpression(tree),
  );
  return value === null
    ? { status: "division-by-zero" }
    : { status: "valued", value, tree };
}

/** 式の計算を、札を2枚ずつまとめる手の並びに直す。まとめた札は、後の札の場所に残る。 */
export function listMake24FormulaCombinations(
  tree: Make24FormulaTree,
): Make24Combination[] {
  if (tree.kind === "number") {
    return [];
  }
  return [
    ...listMake24FormulaCombinations(tree.left),
    ...listMake24FormulaCombinations(tree.right),
    {
      firstIndex: getResultCardIndex(tree.left),
      operator: tree.operator,
      secondIndex: getResultCardIndex(tree.right),
    },
  ];
}

function getResultCardIndex(tree: Make24FormulaTree): number {
  return tree.kind === "number"
    ? tree.cardIndex
    : getResultCardIndex(tree.right);
}

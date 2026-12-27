import type {
  Make24Formula,
  Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import type {
  Make24FormulaEvaluation,
  Make24FormulaFlawReason,
} from "@/games/make-24/puzzle/formula-reading";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import type { Make24Rational } from "@/games/make-24/puzzle/rational";

export const make24OperatorNames = {
  add: "足す",
  subtract: "引く",
  multiply: "掛ける",
  divide: "割る",
} as const satisfies Record<Make24Operator, string>;

const formulaFlawTexts = {
  "unmatched-parenthesis": "かっこが合っていない",
  "missing-operator": "記号が足りない",
  "extra-operator": "記号が余っている",
} as const satisfies Record<Make24FormulaFlawReason, string>;

const DIVISION_BY_ZERO_TEXT = "0で割っているので、答えが出ない";
const AWAITING_CLOSE_TEXT = "閉じかっこを入れると、答え合わせをする";

export function formatMake24RationalName({
  numerator,
  denominator,
}: Make24Rational): string {
  const sign = numerator < 0 ? "マイナス" : "";
  const magnitude = Math.abs(numerator);
  return denominator === 1
    ? `${sign}${magnitude}`
    : `${sign}${denominator}分の${magnitude}`;
}

export function getFormulaTokenName(token: Make24FormulaToken): string {
  switch (token.kind) {
    case "number":
      return String(token.value);
    case "operator":
      return make24OperatorNames[token.operator];
    case "open":
      return "開きかっこ";
    case "close":
      return "閉じかっこ";
  }
}

export function describeFormulaCaret({ tokens, caret }: Make24Formula): string {
  const previous = tokens[caret - 1];
  const next = tokens[caret];
  if (previous && next) {
    return `入力位置は${getFormulaTokenName(previous)}と${getFormulaTokenName(next)}の間`;
  }
  return next ? "入力位置は先頭" : "入力位置は末尾";
}

type FormulaNameInput = {
  formula: Make24Formula;
  suppliedCloseCount: number;
  pendingDigits: string | null;
};

export function describeFormula({
  formula,
  suppliedCloseCount,
  pendingDigits,
}: FormulaNameInput): string {
  const { tokens } = formula;
  if (tokens.length === 0 && pendingDigits === null) {
    return "まだ書いていない";
  }
  return [
    tokens.map(getFormulaTokenName).join(" "),
    suppliedCloseCount > 0 && `末尾に閉じかっこが${suppliedCloseCount}つ入る`,
    pendingDigits !== null && `打ちかけの数字${pendingDigits}`,
    describeFormulaCaret(formula),
  ]
    .filter(Boolean)
    .join("、");
}

/** 4つの数を使い切った式について伝えること。まだ使い切っていなければ `null`。 */
export function describeFormulaEvaluation(
  evaluation: Make24FormulaEvaluation,
): string | null {
  switch (evaluation.status) {
    case "incomplete":
      return null;
    case "awaiting-close":
      return AWAITING_CLOSE_TEXT;
    case "malformed":
      return formulaFlawTexts[evaluation.flaw.reason];
    case "division-by-zero":
      return DIVISION_BY_ZERO_TEXT;
    case "valued":
      return `24ではない。答えは${formatMake24RationalName(evaluation.value)}`;
  }
}

import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import { MAKE_24_CARD_COUNT } from "@/games/make-24/puzzle/rules";

export type Make24FormulaToken =
  | { kind: "number"; cardIndex: number; value: number }
  | { kind: "operator"; operator: Make24Operator }
  | { kind: "open" }
  | { kind: "close" };

/**
 * 書きかけの式。
 * - `caret`: 入力位置の左にある字の数。
 * - `awaitsClose`: 最後に「(」を入れたか「)」を消したので、閉じる所をまだ選んでいるか。
 */
export type Make24Formula = {
  tokens: readonly Make24FormulaToken[];
  caret: number;
  awaitsClose?: boolean;
};

export type Make24FormulaEdit =
  | { type: "insert"; token: Make24FormulaToken }
  | { type: "delete" }
  | { type: "move-caret"; caret: number };

export type Make24FormulaInsertion =
  | { status: "inserted"; formula: Make24Formula }
  | { status: "refused" };

/** 意味の無いかっこを重ねても、式が画面の1行に読める大きさで収まる数。 */
export const MAX_MAKE_24_FORMULA_OPEN_COUNT = 4;
/** 4つの数をつなぐのに要る記号の数。これより多くは入れられない。 */
export const MAX_MAKE_24_FORMULA_OPERATOR_COUNT = MAKE_24_CARD_COUNT - 1;

export const emptyMake24Formula: Make24Formula = { tokens: [], caret: 0 };

/** 同じボタンで入れる字か。 */
export function isSameMake24FormulaToken(
  left: Make24FormulaToken,
  right: Make24FormulaToken,
): boolean {
  if (left.kind === "number") {
    return right.kind === "number" && left.cardIndex === right.cardIndex;
  }
  if (left.kind === "operator") {
    return right.kind === "operator" && left.operator === right.operator;
  }
  return left.kind === right.kind;
}

/** 式に書いた字として同じか。同じ値の数は、別のボタンで入れても同じとみなす。 */
export function readsSameMake24FormulaToken(
  left: Make24FormulaToken,
  right: Make24FormulaToken,
): boolean {
  return left.kind === "number" && right.kind === "number"
    ? left.value === right.value
    : isSameMake24FormulaToken(left, right);
}

export function readsSameMake24FormulaTokens(
  left: readonly Make24FormulaToken[],
  right: readonly Make24FormulaToken[],
): boolean {
  return (
    left.length === right.length &&
    left.every((token, index) => {
      const other = right[index];
      return other !== undefined && readsSameMake24FormulaToken(token, other);
    })
  );
}

export function listUsedMake24CardIndexes(
  tokens: readonly Make24FormulaToken[],
): number[] {
  return tokens.flatMap((token) =>
    token.kind === "number" ? [token.cardIndex] : [],
  );
}

export function countMake24FormulaTokens(
  tokens: readonly Make24FormulaToken[],
  kind: Make24FormulaToken["kind"],
): number {
  return tokens.filter((token) => token.kind === kind).length;
}

/** 数か閉じかっこで、数のまとまりがそこで終わるか。 */
export function endsOperand(token: Make24FormulaToken | undefined): boolean {
  return token?.kind === "number" || token?.kind === "close";
}

function canInsertAtCaret(
  { tokens, caret }: Make24Formula,
  token: Make24FormulaToken,
): boolean {
  const written = tokens.slice(0, caret);
  const followsOperand = endsOperand(written.at(-1));
  switch (token.kind) {
    case "number":
      return (
        !followsOperand &&
        !listUsedMake24CardIndexes(tokens).includes(token.cardIndex)
      );
    case "operator":
      return (
        followsOperand &&
        countMake24FormulaTokens(tokens, "operator") <
          MAX_MAKE_24_FORMULA_OPERATOR_COUNT
      );
    case "open":
      return (
        !followsOperand &&
        countMake24FormulaTokens(tokens, "open") <
          MAX_MAKE_24_FORMULA_OPEN_COUNT
      );
    case "close":
      return (
        followsOperand &&
        countMake24FormulaTokens(written, "open") >
          countMake24FormulaTokens(written, "close") &&
        // 途中のかっこを閉じ直す間だけ、右に余る閉じかっこを1つまで許す。
        countMake24FormulaTokens(tokens, "close") <=
          countMake24FormulaTokens(tokens, "open")
      );
  }
}

/** 入力位置の左右の隣にある記号を、1つの記号に替える。隣に記号が無ければ `null` を返す。 */
function replaceAdjacentOperators(
  { tokens, caret }: Make24Formula,
  token: Make24FormulaToken,
): Make24Formula | null {
  const start = tokens[caret - 1]?.kind === "operator" ? caret - 1 : caret;
  const end = tokens[caret]?.kind === "operator" ? caret + 1 : caret;
  return start === end
    ? null
    : {
        tokens: tokens.toSpliced(start, end - start, token),
        caret: start + 1,
      };
}

/** 左隣とつながる字だけを入れる。右隣とは、途中を直している間つながらなくてよい。 */
export function insertMake24FormulaToken(
  formula: Make24Formula,
  token: Make24FormulaToken,
): Make24FormulaInsertion {
  const replaced =
    token.kind === "operator" ? replaceAdjacentOperators(formula, token) : null;
  if (replaced) {
    return { status: "inserted", formula: replaced };
  }
  if (!canInsertAtCaret(formula, token)) {
    return { status: "refused" };
  }
  const { tokens, caret } = formula;
  return {
    status: "inserted",
    formula: {
      tokens: tokens.toSpliced(caret, 0, token),
      caret: caret + 1,
      awaitsClose: token.kind === "open",
    },
  };
}

export function deleteMake24FormulaToken(
  formula: Make24Formula,
): Make24Formula {
  const { tokens, caret } = formula;
  return caret === 0
    ? formula
    : {
        tokens: tokens.toSpliced(caret - 1, 1),
        caret: caret - 1,
        awaitsClose: tokens[caret - 1]?.kind === "close",
      };
}

export function moveMake24FormulaCaret(
  formula: Make24Formula,
  caret: number,
): Make24Formula {
  const next = Math.min(Math.max(caret, 0), formula.tokens.length);
  return next === formula.caret ? formula : { ...formula, caret: next };
}

export function editMake24Formula(
  formula: Make24Formula,
  edit: Make24FormulaEdit,
): Make24Formula {
  switch (edit.type) {
    case "insert": {
      const insertion = insertMake24FormulaToken(formula, edit.token);
      return insertion.status === "inserted" ? insertion.formula : formula;
    }
    case "delete":
      return deleteMake24FormulaToken(formula);
    case "move-caret":
      return moveMake24FormulaCaret(formula, edit.caret);
  }
}

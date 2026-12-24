import {
  getPendingMake24Digits,
  type Make24DigitTyping,
  typeMake24Digit,
} from "@/games/make-24/play/digit-typing";
import type { Make24FormulaOperationContent } from "@/games/make-24/play/formula-operation";
import {
  deleteMake24FormulaToken,
  insertMake24FormulaToken,
  type Make24Formula,
  type Make24FormulaEdit,
  type Make24FormulaToken,
  moveMake24FormulaCaret,
} from "@/games/make-24/puzzle/formula";

export type Make24FormulaInput =
  | Make24FormulaEdit
  | { type: "type-digit"; digit: string };

/** 書きかけの式と、続けて打っている数字。 */
export type Make24FormulaWriting = {
  formula: Make24Formula;
  digitTyping: Make24DigitTyping | null;
};

export type WrittenMake24Formula = Make24FormulaWriting & {
  operation: Make24FormulaOperationContent;
};

function insertToken(
  { formula }: Make24FormulaWriting,
  token: Make24FormulaToken,
): WrittenMake24Formula {
  const insertion = insertMake24FormulaToken(formula, token);
  if (insertion.status === "refused") {
    return { formula, digitTyping: null, operation: { type: "refused" } };
  }
  const lengthened = insertion.formula.tokens.length > formula.tokens.length;
  return {
    formula: insertion.formula,
    digitTyping: null,
    operation: { type: lengthened ? "inserted" : "replaced", token },
  };
}

function typeDigit(
  numbers: readonly number[],
  { formula, digitTyping }: Make24FormulaWriting,
  digit: string,
): WrittenMake24Formula {
  const typed = typeMake24Digit(numbers, formula, digitTyping, digit);
  if (typed.status === "refused") {
    return { formula, digitTyping, operation: { type: "refused" } };
  }
  const { typing, insertedToken } = typed;
  return {
    formula: typed.formula,
    digitTyping: typing,
    operation: insertedToken
      ? { type: "inserted", token: insertedToken }
      : { type: "digits-pending", digits: typing.digits },
  };
}

function deleteToken({
  formula,
  digitTyping,
}: Make24FormulaWriting): WrittenMake24Formula | null {
  const pendingDigits = getPendingMake24Digits(formula, digitTyping);
  if (pendingDigits !== null) {
    return {
      formula,
      digitTyping: null,
      operation: { type: "digits-cancelled", digits: pendingDigits },
    };
  }
  const token = formula.tokens[formula.caret - 1];
  return token
    ? {
        formula: deleteMake24FormulaToken(formula),
        digitTyping: null,
        operation: { type: "deleted", token },
      }
    : null;
}

function moveCaret(
  { formula, digitTyping }: Make24FormulaWriting,
  caret: number,
): WrittenMake24Formula | null {
  const moved = moveMake24FormulaCaret(formula, caret);
  return moved === formula && digitTyping === null
    ? null
    : {
        formula: moved,
        digitTyping: null,
        operation: { type: "caret-moved" },
      };
}

/** 押しやキーの1回分を式に当てる。式も打ちかけの数字も変わらず、知らせることも無ければ `null` を返す。 */
export function writeMake24Formula(
  numbers: readonly number[],
  writing: Make24FormulaWriting,
  input: Make24FormulaInput,
): WrittenMake24Formula | null {
  switch (input.type) {
    case "insert":
      return insertToken(writing, input.token);
    case "type-digit":
      return typeDigit(numbers, writing, input.digit);
    case "delete":
      return deleteToken(writing);
    case "move-caret":
      return moveCaret(writing, input.caret);
  }
}

import {
  insertMake24FormulaToken,
  listUsedMake24CardIndexes,
  type Make24Formula,
  type Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";

/** 続けて打っている数字と、打ち始める前の式。 */
export type Make24DigitTyping = {
  digits: string;
  before: Make24Formula;
};

export type Make24DigitTypingResult =
  | {
      status: "typed";
      formula: Make24Formula;
      typing: Make24DigitTyping;
      /** 打った数字で決まった数。まだ決まらなければ `null`。 */
      insertedToken: Make24FormulaToken | null;
    }
  | { status: "refused" };

function findTypedCardIndex(
  numbers: readonly number[],
  unusedIndexes: readonly number[],
  digits: string,
): number | null {
  const exactIndex = unusedIndexes.find(
    (index) => String(numbers[index]) === digits,
  );
  if (exactIndex !== undefined) {
    return exactIndex;
  }
  const startingIndexes = unusedIndexes.filter((index) =>
    String(numbers[index]).startsWith(digits),
  );
  const [value, ...otherValues] = new Set(
    startingIndexes.map((index) => numbers[index]),
  );
  return value !== undefined && otherValues.length === 0
    ? (startingIndexes[0] ?? null)
    : null;
}

function readTypedDigits(
  numbers: readonly number[],
  before: Make24Formula,
  digits: string,
): Make24DigitTypingResult {
  const usedIndexes = listUsedMake24CardIndexes(before.tokens);
  const unusedIndexes = numbers.flatMap((_, index) =>
    usedIndexes.includes(index) ? [] : [index],
  );
  const candidateIndex = unusedIndexes.find((index) =>
    String(numbers[index]).startsWith(digits),
  );
  if (candidateIndex === undefined) {
    return { status: "refused" };
  }

  const cardIndex = findTypedCardIndex(numbers, unusedIndexes, digits);
  const insertedIndex = cardIndex ?? candidateIndex;
  const token: Make24FormulaToken = {
    kind: "number",
    cardIndex: insertedIndex,
    value: numbers[insertedIndex] ?? 0,
  };
  const insertion = insertMake24FormulaToken(before, token);
  return insertion.status === "refused"
    ? insertion
    : {
        status: "typed",
        formula: cardIndex === null ? before : insertion.formula,
        typing: { digits, before },
        insertedToken: cardIndex === null ? null : token,
      };
}

/** 打ったが、どの数かまだ決まらず、式に入っていない数字。 */
export function getPendingMake24Digits(
  formula: Make24Formula,
  typing: Make24DigitTyping | null,
): string | null {
  return typing && typing.before.tokens.length === formula.tokens.length
    ? typing.digits
    : null;
}

/** 打った数字で決まる数を入れ、続きの数字で別の数に決まれば入れ替える。続きとして読めない数字は、新しい打ち始めとして読む。 */
export function typeMake24Digit(
  numbers: readonly number[],
  formula: Make24Formula,
  typing: Make24DigitTyping | null,
  digit: string,
): Make24DigitTypingResult {
  const continued =
    typing &&
    readTypedDigits(numbers, typing.before, `${typing.digits}${digit}`);
  return continued?.status === "typed"
    ? continued
    : readTypedDigits(numbers, formula, digit);
}

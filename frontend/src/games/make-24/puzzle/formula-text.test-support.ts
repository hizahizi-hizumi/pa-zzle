import type { Make24FormulaToken } from "@/games/make-24/puzzle/formula";
import {
  make24OperatorSymbols,
  make24Operators,
} from "@/games/make-24/puzzle/operator";

/** 式の文字を字の列にする。数の札の場所は `numbers` の並びから左から順に割り当て、`numbers` が無ければ書かれた順にする。 */
export function parseMake24FormulaText(
  text: string,
  numbers?: readonly (number | null)[],
): Make24FormulaToken[] {
  const usedIndexes = new Set<number>();

  function takeCardIndex(value: number): number {
    const cardIndex = numbers
      ? numbers.findIndex(
          (number, index) => number === value && !usedIndexes.has(index),
        )
      : usedIndexes.size;
    usedIndexes.add(cardIndex);
    return cardIndex;
  }

  return (text.match(/\d+|[^\d ]/g) ?? []).map((part) => {
    if (part === "(") {
      return { kind: "open" };
    }
    if (part === ")") {
      return { kind: "close" };
    }
    const operator = make24Operators.find(
      (candidate) => make24OperatorSymbols[candidate] === part,
    );
    const value = Number(part);
    return operator
      ? { kind: "operator", operator }
      : { kind: "number", cardIndex: takeCardIndex(value), value };
  });
}

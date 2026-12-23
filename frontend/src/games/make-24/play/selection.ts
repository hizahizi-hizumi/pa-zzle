import {
  listRemainingMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";

/** 「数・記号・数」の順に押す途中で、先に選んだ札と記号。 */
export type Make24Selection = {
  cardIndex: number;
  operator: Make24Operator | null;
};

export type Make24CardPress =
  | { type: "select"; selection: Make24Selection | null }
  | { type: "combine"; combination: Make24Combination };

export function pressMake24Card(
  cards: Make24Cards,
  selection: Make24Selection | null,
  cardIndex: number,
): Make24CardPress {
  if (!cards[cardIndex] || listRemainingMake24Cards(cards).length < 2) {
    return { type: "select", selection };
  }
  if (selection?.cardIndex === cardIndex) {
    return { type: "select", selection: null };
  }
  if (selection === null || selection.operator === null) {
    return { type: "select", selection: { cardIndex, operator: null } };
  }
  return {
    type: "combine",
    combination: {
      firstIndex: selection.cardIndex,
      operator: selection.operator,
      secondIndex: cardIndex,
    },
  };
}

export function pressMake24Operator(
  selection: Make24Selection | null,
  operator: Make24Operator,
): Make24Selection | null {
  return (
    selection && {
      ...selection,
      operator: selection.operator === operator ? null : operator,
    }
  );
}

/** できた札は、続けて次の計算に使えるよう選んだままにする。 */
export function selectCombinedMake24Card(
  cards: Make24Cards,
  cardIndex: number,
): Make24Selection | null {
  return listRemainingMake24Cards(cards).length < 2
    ? null
    : { cardIndex, operator: null };
}

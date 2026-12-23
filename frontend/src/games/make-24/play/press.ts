import type { Make24Card, Make24Cards } from "@/games/make-24/puzzle/cards";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import { isLastMake24CardLeft } from "@/games/make-24/puzzle/rules";
import type {
  Make24Combination,
  Make24CombinationResult,
} from "@/games/make-24/puzzle/transitions";

/** 「数・記号・数」の順に押す途中で、先に選んだ札と記号。 */
export type Make24Selection = {
  cardIndex: number;
  operator: Make24Operator | null;
  /** 計算や待ったの後に、押さずに選ばれた札か。 */
  automatic?: true;
};

/**
 * 押しても選びも盤面も変わらない理由。
 * - `card-missing`: 記号より先に札を選んでいない。
 * - `last-card`: 札が最後の1枚で、合わせる相手がいない。
 */
export type Make24RefusalReason = "card-missing" | "last-card";

export type Make24Press =
  | { type: "select"; selection: Make24Selection | null }
  | { type: "combine"; combination: Make24Combination }
  | { type: "refuse"; reason: Make24RefusalReason };

/** 効果音と盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type Make24Operation = { id: number } & (
  | {
      type: "combined";
      firstIndex: number;
      secondIndex: number;
      firstCard: Make24Card;
      secondCard: Make24Card;
    }
  | { type: "division-by-zero"; firstIndex: number; secondIndex: number }
  | { type: Make24RefusalReason }
);

export function pressMake24Card(
  cards: Make24Cards,
  selection: Make24Selection | null,
  cardIndex: number,
): Make24Press {
  if (!cards[cardIndex]) {
    return { type: "select", selection };
  }
  if (isLastMake24CardLeft(cards)) {
    return { type: "refuse", reason: "last-card" };
  }
  if (selection?.cardIndex === cardIndex) {
    // 自動で選ばれた札を、続きに使おうと押したときに外さない。
    return {
      type: "select",
      selection: selection.automatic ? { cardIndex, operator: null } : null,
    };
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
  cards: Make24Cards,
  selection: Make24Selection | null,
  operator: Make24Operator,
): Exclude<Make24Press, { type: "combine" }> {
  if (selection === null) {
    return {
      type: "refuse",
      reason: isLastMake24CardLeft(cards) ? "last-card" : "card-missing",
    };
  }
  return {
    type: "select",
    selection: {
      cardIndex: selection.cardIndex,
      operator: selection.operator === operator ? null : operator,
    },
  };
}

export function selectCombinedMake24Card(
  cards: Make24Cards,
  cardIndex: number,
): Make24Selection | null {
  return isLastMake24CardLeft(cards)
    ? null
    : { cardIndex, operator: null, automatic: true };
}

/** 待ったで戻した手の、1つ目に使った札だけを選んだ状態。別の記号や相手を続けて試せるようにする。 */
export function selectUndoneMake24Card(
  cardsBeforeUndo: Make24Cards,
  cardsAfterUndo: Make24Cards,
): Make24Selection | null {
  const cardIndex = cardsAfterUndo.findIndex(
    (card, index) => card !== null && cardsBeforeUndo[index] === null,
  );
  return cardIndex < 0 ? null : { cardIndex, operator: null, automatic: true };
}

export function createMake24CombinationOperation(
  id: number,
  cardsBefore: Make24Cards,
  { firstIndex, secondIndex }: Make24Combination,
  outcome: Make24CombinationResult["status"],
): Make24Operation | null {
  const firstCard = cardsBefore[firstIndex];
  const secondCard = cardsBefore[secondIndex];
  if (outcome === "ignored" || !firstCard || !secondCard) {
    return null;
  }
  return outcome === "combined"
    ? { id, type: outcome, firstIndex, secondIndex, firstCard, secondCard }
    : { id, type: outcome, firstIndex, secondIndex };
}

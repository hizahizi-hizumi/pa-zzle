import { useCallback, useRef, useState } from "react";

import {
  createMake24CombinationOperation,
  type Make24Operation,
  type Make24Press,
  type Make24Selection,
  pressMake24Card,
  pressMake24Operator,
  selectCombinedMake24Card,
} from "@/games/make-24/play/press";
import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import type {
  Make24Combination,
  Make24CombinationResult,
} from "@/games/make-24/puzzle/transitions";

export type Make24BoardInput = {
  selection: Make24Selection | null;
  operation: Make24Operation | null;
  pressCard: (cardIndex: number) => void;
  pressOperator: (operator: Make24Operator) => void;
  clearSelection: () => void;
  /** 知らせを消し、選びを `selection` にする。 */
  reset: (selection?: Make24Selection | null) => void;
};

/** プレイとして残さない盤面（チュートリアルと遊び方の例）で、本番と同じ押し方を受ける。 */
export function useMake24BoardInput(
  cards: Make24Cards,
  onCombine: (combination: Make24Combination) => Make24CombinationResult,
  initialSelection: Make24Selection | null = null,
): Make24BoardInput {
  const [selection, setSelection] = useState(initialSelection);
  const [operation, setOperation] = useState<Make24Operation | null>(null);
  const operationIdRef = useRef(0);

  function apply(press: Make24Press): void {
    if (press.type === "select") {
      setSelection(press.selection);
      return;
    }
    operationIdRef.current += 1;
    const id = operationIdRef.current;
    if (press.type === "refuse") {
      setOperation({ id, type: press.reason });
      return;
    }
    const { combination } = press;
    const result = onCombine(combination);
    setOperation(
      createMake24CombinationOperation(id, cards, combination, result.status),
    );
    if (result.status === "combined") {
      setSelection(
        selectCombinedMake24Card(result.cards, combination.secondIndex),
      );
    } else if (result.status === "ignored") {
      setSelection(null);
    }
  }

  const clearSelection = useCallback(() => setSelection(null), []);

  // 開き直しても同じ操作とみなされないよう、操作の番号は数え直さない。
  const reset = useCallback((nextSelection: Make24Selection | null = null) => {
    setSelection(nextSelection);
    setOperation(null);
  }, []);

  return {
    selection,
    operation,
    pressCard(cardIndex) {
      apply(pressMake24Card(cards, selection, cardIndex));
    },
    pressOperator(operator) {
      apply(pressMake24Operator(cards, selection, operator));
    },
    clearSelection,
    reset,
  };
}

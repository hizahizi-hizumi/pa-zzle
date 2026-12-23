import { useLayoutEffect, useRef } from "react";

import { useTouchTap } from "@/components/touch-tap";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import type { Make24Selection } from "@/games/make-24/play/selection";
import type { Make24Operation } from "@/games/make-24/play/use-make-24-play";
import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import {
  type Make24Operator,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import { animateMake24DivisionRejection } from "@/games/make-24/ui/board/animate-division-rejection";
import { Make24CardButton } from "@/games/make-24/ui/board/Make24Board/Make24CardButton";
import { Make24OperatorButton } from "@/games/make-24/ui/board/Make24Board/Make24OperatorButton";
import { workshopColorStyle } from "@/games/make-24/ui/workshop-colors";

type Make24BoardProps = {
  label?: string;
  cards: Make24Cards;
  selection: Make24Selection | null;
  operation: Make24Operation | null;
  completed: boolean;
  interactionDisabled: boolean;
  onPressCard: (cardIndex: number) => void;
  onPressOperator: (operator: Make24Operator) => void;
};

/** 札の正方形の下に置く、記号の段と間の高さ。 */
export const MAKE_24_OPERATOR_ROW_HEIGHT = "4.25rem";

export function Make24Board({
  label = `${MAKE_24_DISPLAY_NAME}盤面`,
  cards,
  selection,
  operation,
  completed,
  interactionDisabled,
  onPressCard,
  onPressOperator,
}: Make24BoardProps) {
  const { getTapHandlers } = useTouchTap();
  const cardsRef = useRef<HTMLDivElement>(null);
  const shownOperationIdRef = useRef(operation?.id ?? null);

  useLayoutEffect(() => {
    if (!operation || shownOperationIdRef.current === operation.id) {
      return;
    }
    shownOperationIdRef.current = operation.id;
    if (operation.type === "division-by-zero") {
      animateMake24DivisionRejection(
        cardsRef.current?.children[operation.cardIndex],
      );
    }
  }, [operation]);

  return (
    <div
      role="group"
      aria-label={label}
      data-completed={completed || undefined}
      className="flex w-full flex-col gap-3"
      style={workshopColorStyle}
    >
      <div
        ref={cardsRef}
        className="grid aspect-square w-full grid-cols-2 grid-rows-2 gap-3"
      >
        {cards.map((card, cardIndex) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: 札の置き場所は並び順そのものが識別になる
            key={cardIndex}
            className="min-h-0 min-w-0 rounded-lg bg-(--workshop-mold)"
          >
            {card && (
              <Make24CardButton
                card={card}
                selected={selection?.cardIndex === cardIndex}
                finished={completed}
                interactionDisabled={interactionDisabled}
                tapHandlers={getTapHandlers(() => onPressCard(cardIndex))}
              />
            )}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-3">
        {make24Operators.map((operator) => (
          <Make24OperatorButton
            key={operator}
            operator={operator}
            selected={selection?.operator === operator}
            disabled={interactionDisabled || selection === null}
            tapHandlers={getTapHandlers(() => onPressOperator(operator))}
          />
        ))}
      </div>
    </div>
  );
}

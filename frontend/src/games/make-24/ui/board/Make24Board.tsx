import { useLayoutEffect, useRef, useState } from "react";

import { useTouchTap } from "@/components/touch-tap";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import type {
  Make24Operation,
  Make24Selection,
} from "@/games/make-24/play/press";
import {
  listRemainingMake24Cards,
  type Make24Cards,
} from "@/games/make-24/puzzle/cards";
import {
  type Make24Operator,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import { isLastMake24CardLeft } from "@/games/make-24/puzzle/rules";
import {
  getMake24BoardHeight,
  getMake24IngotRect,
  getMake24RectStyle,
  make24MoldRect,
} from "@/games/make-24/ui/board/board-geometry";
import { Hearth } from "@/games/make-24/ui/board/Make24Board/Hearth";
import { Make24CardButton } from "@/games/make-24/ui/board/Make24Board/Make24CardButton";
import { Make24OperatorButton } from "@/games/make-24/ui/board/Make24Board/Make24OperatorButton";
import { MeltingIngots } from "@/games/make-24/ui/board/Make24Board/MeltingIngots";
import { TargetMold } from "@/games/make-24/ui/board/Make24Board/TargetMold";
import { Make24Ingot } from "@/games/make-24/ui/board/Make24Ingot";
import { animateMergedIngot } from "@/games/make-24/ui/board/motion/merge-motion";
import {
  animateRepelledIngots,
  animateSelectableIngots,
  animateUnfitIngot,
} from "@/games/make-24/ui/board/motion/refusal-motion";
import {
  type Make24KeyboardShortcuts,
  useMake24Keyboard,
} from "@/games/make-24/ui/board/use-make-24-keyboard";
import { workshopColorStyle } from "@/games/make-24/ui/workshop-colors";

type Make24BoardProps = {
  label?: string;
  /** 札の置き場所は2つずつ段に並ぶ。遊び方の例では、残った2枚だけを1段の盤面で見せる。 */
  cards: Make24Cards;
  selection: Make24Selection | null;
  operation: Make24Operation | null;
  completed: boolean;
  interactionDisabled: boolean;
  keyboardShortcuts?: Make24KeyboardShortcuts;
  onPressCard: (cardIndex: number) => void;
  onPressOperator: (operator: Make24Operator) => void;
};

export function Make24Board({
  label = `${MAKE_24_DISPLAY_NAME}盤面`,
  cards,
  selection,
  operation,
  completed,
  interactionDisabled,
  keyboardShortcuts,
  onPressCard,
  onPressOperator,
}: Make24BoardProps) {
  const { getTapHandlers } = useTouchTap();
  const boardRef = useRef<HTMLDivElement>(null);
  const placeRefs = useRef(new Map<number, HTMLDivElement>());
  // 読み込み直した直後に復元した操作では、動きを流さない。
  const [restoredOperationId] = useState(operation?.id ?? null);
  const animatedOperationIdRef = useRef(restoredOperationId);
  const runningAnimationsRef = useRef<readonly Animation[]>([]);
  const stuck = !completed && isLastMake24CardLeft(cards);
  const [finishedCard = null] = completed
    ? listRemainingMake24Cards(cards)
    : [];

  useMake24Keyboard({
    boardRef,
    cards,
    selecting: selection !== null,
    interactionDisabled,
    shortcuts: keyboardShortcuts,
    onPressCard,
    onPressOperator,
  });

  useLayoutEffect(() => {
    const operationId = operation?.id ?? null;
    if (animatedOperationIdRef.current === operationId) {
      return;
    }
    animatedOperationIdRef.current = operationId;
    // 待ったや次の操作で同じ場所に別の地金が来ても、前の手の動きを続けない。
    for (const animation of runningAnimationsRef.current) {
      animation.cancel();
    }
    const places = placeRefs.current;
    function animateUnfit(cardIndex: number, afterMerge: boolean) {
      return animateUnfitIngot(
        places.get(cardIndex) ?? null,
        getMake24IngotRect(cardIndex),
        make24MoldRect,
        { afterMerge },
      );
    }
    function animateOperation(): readonly Animation[] {
      switch (operation?.type) {
        case undefined:
          return [];
        case "combined":
          return [
            ...animateMergedIngot(places.get(operation.secondIndex) ?? null),
            ...(stuck ? animateUnfit(operation.secondIndex, true) : []),
          ];
        case "division-by-zero":
          return animateRepelledIngots(
            places.get(operation.firstIndex) ?? null,
            places.get(operation.secondIndex) ?? null,
            operation.firstIndex,
            operation.secondIndex,
          );
        case "card-missing":
          return animateSelectableIngots(
            cards.flatMap((card, index) => (card && places.get(index)) || []),
          );
        case "last-card":
          return animateUnfit(
            cards.findIndex((card) => card !== null),
            false,
          );
      }
    }
    runningAnimationsRef.current = animateOperation();
  }, [operation, cards, stuck]);

  return (
    <div
      ref={boardRef}
      role="group"
      aria-label={label}
      data-completed={completed || undefined}
      className="w-full [container-type:inline-size]"
      style={workshopColorStyle}
    >
      <div
        className="relative w-full"
        style={{ height: `${getMake24BoardHeight(cards.length)}cqw` }}
      >
        <Hearth cardPlaceCount={cards.length} goldLit={completed} />
        <TargetMold finishedCard={finishedCard} />
        {cards.map((card, cardIndex) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: 札の置き場所は並び順そのものが識別になる
            key={cardIndex}
            ref={(element) => {
              if (element) {
                placeRefs.current.set(cardIndex, element);
              }
              return () => {
                placeRefs.current.delete(cardIndex);
              };
            }}
            className="absolute"
            style={getMake24RectStyle(getMake24IngotRect(cardIndex))}
          >
            {card &&
              (completed ? (
                <span
                  data-finished-ingot={cardIndex}
                  className="absolute inset-0 opacity-0"
                >
                  <Make24Ingot card={card} tone="silver" />
                </span>
              ) : (
                <Make24CardButton
                  cardIndex={cardIndex}
                  card={card}
                  selected={selection?.cardIndex === cardIndex}
                  stuck={stuck}
                  interactionDisabled={interactionDisabled}
                  tapHandlers={getTapHandlers(() => onPressCard(cardIndex))}
                />
              ))}
          </div>
        ))}
        {operation?.type === "combined" &&
          operation.id !== restoredOperationId && (
            <MeltingIngots key={operation.id} operation={operation} />
          )}
        {make24Operators.map((operator) => (
          <Make24OperatorButton
            key={operator}
            operator={operator}
            cardPlaceCount={cards.length}
            selected={selection?.operator === operator}
            ready={selection !== null}
            interactionDisabled={interactionDisabled}
            tapHandlers={getTapHandlers(() => onPressOperator(operator))}
          />
        ))}
      </div>
    </div>
  );
}

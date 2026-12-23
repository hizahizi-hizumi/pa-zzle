import { type RefObject, useEffect } from "react";

import type { Make24Cards } from "@/games/make-24/puzzle/cards";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import {
  findMake24ArrowTarget,
  findMake24CardByDigitKey,
  findMake24OperatorByKey,
  isMake24ArrowKey,
  MAKE_24_CLEAR_SELECTION_KEY,
  MAKE_24_UNDO_KEY,
  type Make24KeyTarget,
} from "@/games/make-24/ui/board/keyboard-input";

export type Make24KeyboardShortcuts = {
  /** 盤面の外にフォーカスがあってもキーを受ける範囲。ここの外へ描くメニューやダイアログの操作は受けない。 */
  areaRef: RefObject<HTMLElement | null>;
  onClearSelection: () => void;
  onUndo: () => void;
};

type Make24KeyboardInput = {
  boardRef: RefObject<HTMLElement | null>;
  cards: Make24Cards;
  interactionDisabled: boolean;
  shortcuts: Make24KeyboardShortcuts | undefined;
  onPressCard: (cardIndex: number) => void;
  onPressOperator: (operator: Make24Operator) => void;
};

function createKeyTargetName({ kind, index }: Make24KeyTarget): string {
  return `${kind}-${index}`;
}

export function getMake24KeyTargetProps(target: Make24KeyTarget) {
  return { "data-key-target": createKeyTargetName(target) };
}

function readKeyTarget(element: EventTarget | null): Make24KeyTarget | null {
  const name =
    element instanceof HTMLElement ? element.dataset.keyTarget : undefined;
  const [kind, index] = name?.split("-") ?? [];
  return kind === "card" || kind === "operator"
    ? { kind, index: Number(index) }
    : null;
}

export function useMake24Keyboard({
  boardRef,
  cards,
  interactionDisabled,
  shortcuts,
  onPressCard,
  onPressOperator,
}: Make24KeyboardInput): void {
  useEffect(() => {
    if (interactionDisabled) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      const { target } = event;
      const board = boardRef.current;
      const targetsBoard = target instanceof Node && board?.contains(target);
      const targetsArea =
        shortcuts !== undefined &&
        (target === document.body ||
          (target instanceof Node &&
            shortcuts.areaRef.current?.contains(target)));
      // 記号の + と * は Shift と一緒に打つ配列があるので、Shift は除かない。
      if (
        !(targetsBoard || targetsArea) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }

      if (isMake24ArrowKey(event.key)) {
        event.preventDefault();
        const next = findMake24ArrowTarget(
          cards,
          readKeyTarget(target),
          event.key,
        );
        if (next) {
          board
            ?.querySelector<HTMLElement>(
              `[data-key-target="${createKeyTargetName(next)}"]`,
            )
            ?.focus();
        }
        return;
      }
      if (event.repeat) {
        return;
      }

      const operator = findMake24OperatorByKey(event.key);
      if (operator !== null) {
        event.preventDefault();
        onPressOperator(operator);
        return;
      }
      const cardIndex = findMake24CardByDigitKey(cards, event.key);
      if (cardIndex !== null) {
        onPressCard(cardIndex);
      } else if (event.key === MAKE_24_CLEAR_SELECTION_KEY) {
        shortcuts?.onClearSelection();
      } else if (event.key === MAKE_24_UNDO_KEY && shortcuts) {
        event.preventDefault();
        shortcuts.onUndo();
      }
    }

    // 見出しのメニューボタンが下向き矢印キーで開くため、捕捉段階で既定の動作を止める。
    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [
    boardRef,
    cards,
    interactionDisabled,
    shortcuts,
    onPressCard,
    onPressOperator,
  ]);
}

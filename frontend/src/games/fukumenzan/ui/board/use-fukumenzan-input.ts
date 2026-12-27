import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";

import { useTouchTap } from "@/components/touch-tap";
import type { FukumenzanSelection } from "@/games/fukumenzan/play/fukumenzan-play-state";
import {
  type FukumenzanDigit,
  type FukumenzanPuzzleState,
  fukumenzanDigits,
} from "@/games/fukumenzan/puzzle/state";

// x・yは札の中心の画面座標。
export type FukumenzanCardDrag = {
  digit: FukumenzanDigit;
  fromLetter: number | null;
  x: number;
  y: number;
  overLetter: number | null;
};

type PendingDrag = {
  pointerId: number;
  digit: FukumenzanDigit;
  fromLetter: number | null;
  startX: number;
  startY: number;
  lift: number;
  active: boolean;
};

export type FukumenzanInputHandlers = {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
  onClick: (event: ReactMouseEvent<HTMLElement>) => void;
};

const DRAG_THRESHOLD_PX = 8;
// タッチでは指で札を隠さないよう持ち上げるが、落とし先は指の位置で判定する。
const TOUCH_DRAG_LIFT_PX = 56;

const LETTER_ATTRIBUTE = "data-fukumenzan-letter";
const CARD_ROW_ATTRIBUTE = "data-fukumenzan-card-row";
const SELECTION_KEEPER_ATTRIBUTE = "data-fukumenzan-keeps-selection";

export const fukumenzanSelectionKeeperAttributes = {
  [SELECTION_KEEPER_ATTRIBUTE]: "",
} as const;

export const fukumenzanDropTargetAttributes = {
  letter(letter: number) {
    return { [LETTER_ATTRIBUTE]: letter };
  },
  cardRow: { [CARD_ROW_ATTRIBUTE]: "" },
} as const;

type DropTarget = { kind: "letter"; letter: number } | { kind: "card-row" };

function findDropTarget(
  x: number,
  y: number,
  scope: HTMLElement | null,
): DropTarget | null {
  const pointed = document.elementFromPoint?.(x, y) ?? null;
  const element = scope === null || scope.contains(pointed) ? pointed : null;
  const letterElement = element?.closest(`[${LETTER_ATTRIBUTE}]`);
  if (letterElement) {
    return {
      kind: "letter",
      letter: Number(letterElement.getAttribute(LETTER_ATTRIBUTE)),
    };
  }
  return element?.closest(`[${CARD_ROW_ATTRIBUTE}]`)
    ? { kind: "card-row" }
    : null;
}

type SelectionActions = {
  selection: FukumenzanSelection;
  notesMode: boolean;
  puzzleState: FukumenzanPuzzleState;
  setSelection: (selection: FukumenzanSelection) => void;
  onPlaceDigit: (letter: number, digit: FukumenzanDigit) => void;
  onReturnDigit: (letter: number) => void;
  onToggleCandidate: (letter: number, digit: FukumenzanDigit) => void;
  onPressUsedSlot?: (letter: number, digit: FukumenzanDigit) => void;
};

function pressCard(actions: SelectionActions, digit: FukumenzanDigit) {
  const { selection, notesMode, setSelection } = actions;
  if (selection?.kind === "letter") {
    if (notesMode) {
      if (actions.puzzleState.placedDigits[selection.letter] === null) {
        actions.onToggleCandidate(selection.letter, digit);
      }
      return;
    }
    actions.onPlaceDigit(selection.letter, digit);
    setSelection(null);
    return;
  }
  setSelection(
    selection?.kind === "card" && selection.digit === digit
      ? null
      : { kind: "card", digit },
  );
}

function pressEmptySlot(actions: SelectionActions, digit: FukumenzanDigit) {
  const { selection, notesMode, puzzleState } = actions;
  if (
    notesMode &&
    selection?.kind === "letter" &&
    puzzleState.placedDigits[selection.letter] === null
  ) {
    actions.onToggleCandidate(selection.letter, digit);
    return;
  }
  if (
    actions.onPressUsedSlot &&
    !notesMode &&
    selection?.kind === "letter" &&
    puzzleState.placedDigits[selection.letter] === null
  ) {
    actions.onPressUsedSlot(selection.letter, digit);
    return;
  }
  returnSelectedDigit(actions);
}

function returnSelectedDigit({
  selection,
  puzzleState,
  setSelection,
  onReturnDigit,
}: SelectionActions) {
  if (
    selection?.kind === "letter" &&
    puzzleState.placedDigits[selection.letter] !== null
  ) {
    onReturnDigit(selection.letter);
  }
  setSelection(null);
}

type FukumenzanInputOptions = {
  puzzleState: FukumenzanPuzzleState;
  interactionDisabled: boolean;
  notesMode: boolean;
  selection: FukumenzanSelection;
  onSelectionChange: (selection: FukumenzanSelection) => void;
  onPlaceDigit: (letter: number, digit: FukumenzanDigit) => void;
  onReturnDigit: (letter: number) => void;
  onToggleCandidate: (letter: number, digit: FukumenzanDigit) => void;
  // チュートリアルが、札を入れられなかった操作にも一言を返すために使う。
  onPressUsedSlot?: (letter: number, digit: FukumenzanDigit) => void;
  dropScopeRef?: RefObject<HTMLElement | null>;
  releaseAreaRef?: RefObject<HTMLElement | null>;
  keyboardAreaRef?: RefObject<HTMLElement | null>;
};

export function useFukumenzanInput({
  puzzleState,
  interactionDisabled,
  notesMode,
  selection,
  onSelectionChange: setSelection,
  onPlaceDigit,
  onReturnDigit,
  onToggleCandidate,
  onPressUsedSlot,
  dropScopeRef,
  releaseAreaRef,
  keyboardAreaRef,
}: FukumenzanInputOptions) {
  // 隣の札を素早く続けて押しても、それぞれ押した札で受けるために使う。
  const { getTapHandlers } = useTouchTap();
  const [drag, setDrag] = useState<FukumenzanCardDrag | null>(null);
  const pendingRef = useRef<PendingDrag | null>(null);
  const draggedRef = useRef(false);

  const shownSelection = interactionDisabled ? null : selection;
  const selecting = selection !== null;

  useEffect(() => {
    if (!selecting) {
      return;
    }
    function releaseOnOutsidePress(event: PointerEvent) {
      const pressed =
        event.target instanceof Element
          ? event.target.closest(
              `[${LETTER_ATTRIBUTE}], [${CARD_ROW_ATTRIBUTE}], [${SELECTION_KEEPER_ATTRIBUTE}]`,
            )
          : null;
      const scope = dropScopeRef?.current ?? null;
      if (pressed !== null && (scope === null || scope.contains(pressed))) {
        return;
      }
      const releaseArea = releaseAreaRef?.current ?? null;
      if (
        releaseArea !== null &&
        !(event.target instanceof Node && releaseArea.contains(event.target))
      ) {
        return;
      }
      setSelection(null);
    }
    document.addEventListener("pointerdown", releaseOnOutsidePress, true);
    return () => {
      document.removeEventListener("pointerdown", releaseOnOutsidePress, true);
    };
  }, [selecting, dropScopeRef, releaseAreaRef, setSelection]);

  function drop(pending: PendingDrag, x: number, y: number) {
    const target = findDropTarget(x, y, dropScopeRef?.current ?? null);
    if (target?.kind === "letter") {
      onPlaceDigit(target.letter, pending.digit);
    } else if (target?.kind === "card-row" && pending.fromLetter !== null) {
      onReturnDigit(pending.fromLetter);
    }
  }

  function getHandlers(
    onTap: () => void,
    dragSource: { digit: FukumenzanDigit; fromLetter: number | null } | null,
  ): FukumenzanInputHandlers {
    const tapHandlers = getTapHandlers(() => {
      if (!interactionDisabled) onTap();
    });
    return {
      onPointerDown(event) {
        if (!event.isPrimary) return;
        draggedRef.current = false;
        if (interactionDisabled || dragSource === null || event.button !== 0) {
          return;
        }
        event.currentTarget.setPointerCapture?.(event.pointerId);
        pendingRef.current = {
          pointerId: event.pointerId,
          ...dragSource,
          startX: event.clientX,
          startY: event.clientY,
          lift: event.pointerType === "mouse" ? 0 : TOUCH_DRAG_LIFT_PX,
          active: false,
        };
      },
      onPointerMove(event) {
        const pending = pendingRef.current;
        if (pending === null || pending.pointerId !== event.pointerId) return;
        if (
          !pending.active &&
          Math.hypot(
            event.clientX - pending.startX,
            event.clientY - pending.startY,
          ) < DRAG_THRESHOLD_PX
        ) {
          return;
        }
        pending.active = true;
        const target = findDropTarget(
          event.clientX,
          event.clientY,
          dropScopeRef?.current ?? null,
        );
        setDrag({
          digit: pending.digit,
          fromLetter: pending.fromLetter,
          x: event.clientX,
          y: event.clientY - pending.lift,
          overLetter: target?.kind === "letter" ? target.letter : null,
        });
      },
      onPointerUp(event) {
        const pending = pendingRef.current;
        if (pending?.pointerId === event.pointerId) {
          pendingRef.current = null;
          if (pending.active) {
            draggedRef.current = true;
            setDrag(null);
            setSelection(null);
            drop(pending, event.clientX, event.clientY);
            return;
          }
        }
        tapHandlers.onPointerUp(event);
      },
      onPointerCancel(event) {
        if (pendingRef.current?.pointerId !== event.pointerId) return;
        pendingRef.current = null;
        setDrag(null);
      },
      onClick(event) {
        if (draggedRef.current && event.detail !== 0) {
          draggedRef.current = false;
          return;
        }
        tapHandlers.onClick(event);
      },
    };
  }

  function getLetterHandlers(letter: number): FukumenzanInputHandlers {
    const placed = puzzleState.placedDigits[letter] ?? null;
    return getHandlers(
      () => {
        if (selection?.kind === "card") {
          if (notesMode) {
            onToggleCandidate(letter, selection.digit);
            return;
          }
          onPlaceDigit(letter, selection.digit);
          setSelection(null);
          return;
        }
        setSelection(
          selection?.kind === "letter" && selection.letter === letter
            ? null
            : { kind: "letter", letter },
        );
      },
      placed === null ? null : { digit: placed, fromLetter: letter },
    );
  }

  const actions: SelectionActions = {
    selection,
    notesMode,
    puzzleState,
    setSelection,
    onPlaceDigit,
    onReturnDigit,
    onToggleCandidate,
    onPressUsedSlot,
  };

  function getCardHandlers(digit: FukumenzanDigit): FukumenzanInputHandlers {
    return getHandlers(() => pressCard(actions, digit), {
      digit,
      fromLetter: null,
    });
  }

  function getEmptySlotHandlers(
    digit: FukumenzanDigit,
  ): FukumenzanInputHandlers {
    return getHandlers(() => pressEmptySlot(actions, digit), null);
  }

  // Safari ではクリックでボタンにフォーカスが移らないため、body にフォーカスがあるときもキーを受ける。
  useEffect(() => {
    if (keyboardAreaRef === undefined || interactionDisabled) return;
    const keyActions: SelectionActions = {
      selection,
      notesMode,
      puzzleState,
      setSelection,
      onPlaceDigit,
      onReturnDigit,
      onToggleCandidate,
    };

    function handleKeyDown(event: KeyboardEvent) {
      const { target } = event;
      const targetsArea =
        target === document.body ||
        (target instanceof Node &&
          (keyboardAreaRef?.current?.contains(target) ?? false));
      if (
        !targetsArea ||
        event.defaultPrevented ||
        event.repeat ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }

      if (event.key === "Escape") {
        setSelection(null);
        return;
      }
      if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        returnSelectedDigit(keyActions);
        return;
      }
      const digit = fukumenzanDigits.find((value) => `${value}` === event.key);
      if (digit === undefined) {
        return;
      }
      if (!puzzleState.placedDigits.includes(digit)) {
        event.preventDefault();
        pressCard(keyActions, digit);
        return;
      }
      if (
        notesMode &&
        selection?.kind === "letter" &&
        puzzleState.placedDigits[selection.letter] === null
      ) {
        event.preventDefault();
        onToggleCandidate(selection.letter, digit);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    keyboardAreaRef,
    interactionDisabled,
    selection,
    notesMode,
    puzzleState,
    setSelection,
    onPlaceDigit,
    onReturnDigit,
    onToggleCandidate,
  ]);

  return {
    selection: shownSelection,
    drag: interactionDisabled ? null : drag,
    getLetterHandlers,
    getCardHandlers,
    getEmptySlotHandlers,
  };
}

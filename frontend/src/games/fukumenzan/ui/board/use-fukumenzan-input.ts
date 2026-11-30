import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";

import { useTouchTap } from "@/components/touch-tap";
import type { FukumenzanSelection } from "@/games/fukumenzan/play/use-fukumenzan-play";
import {
  type FukumenzanDigit,
  type FukumenzanPuzzleState,
  fukumenzanDigits,
} from "@/games/fukumenzan/puzzle/state";

/** 運んでいる札。`x`・`y` は運んでいる札を描く中心の、画面上の位置。 */
export type FukumenzanCardDrag = {
  digit: FukumenzanDigit;
  fromLetter: number | null;
  x: number;
  y: number;
  /** 指の下にある文字。離すとこの文字に入る。 */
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

/** 押すと運ぶを分ける、指が動いた距離。 */
const DRAG_THRESHOLD_PX = 8;
/**
 * 指で隠れないよう、タッチで運ぶ札を指より上に描く距離（札の中心まで）。落とし先は指の下で決め、その文字に輪郭を付けて示す。
 * 落とし先を描いた札の下で決めると、指で狙った文字の1段上の文字に入ってしまう。
 */
const TOUCH_DRAG_LIFT_PX = 56;

const LETTER_ATTRIBUTE = "data-fukumenzan-letter";
const CARD_ROW_ATTRIBUTE = "data-fukumenzan-card-row";
const SELECTION_KEEPER_ATTRIBUTE = "data-fukumenzan-keeps-selection";

/**
 * 押しても選びを外さない所。メモの切り替えに付け、選んだ文字のまま切り替えて、続けて押した札をその文字に入れるか
 * × にするかを選べるようにする。
 */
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

/** 選びを読み、札を入れる・戻す・× を付け外しする手。札を押したときと、キーボードの操作とで共用する。 */
type SelectionActions = {
  selection: FukumenzanSelection;
  notesMode: boolean;
  puzzleState: FukumenzanPuzzleState;
  setSelection: (selection: FukumenzanSelection) => void;
  onPlaceDigit: (letter: number, digit: FukumenzanDigit) => void;
  onReturnDigit: (letter: number) => void;
  onToggleCross: (letter: number, digit: FukumenzanDigit) => void;
};

/** 列の札を押す。文字を選んでいればその文字に入れ（メモがオンなら × を付け外しし）、選んでいなければ札を選ぶ。 */
function pressCard(actions: SelectionActions, digit: FukumenzanDigit) {
  const { selection, notesMode, setSelection } = actions;
  if (selection?.kind === "letter") {
    if (notesMode) {
      actions.onToggleCross(selection.letter, digit);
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

/** 選んだ文字に札が入っていれば、その札を列へ戻す。列の空いた所を押したときと、Backspace・Delete で使う。 */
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
  /** メモの切り替え。オンの間は、文字と札を押すと × を付け外しする。運ぶ操作はオンの間も札を入れる。 */
  notesMode: boolean;
  /**
   * 押して選んでいる文字か札。札と文字をどちらの順で押しても、札をその文字に入れる。メモの切り替えがオンの間は、入れる代わりに
   * その文字のその札に × を付け外しする。札の入った文字を選んでから別の文字を押すと札をその文字へ移し、列の空いた所を押すと札を列へ戻す。
   */
  selection: FukumenzanSelection;
  onSelectionChange: (selection: FukumenzanSelection) => void;
  onPlaceDigit: (letter: number, digit: FukumenzanDigit) => void;
  onReturnDigit: (letter: number) => void;
  onToggleCross: (letter: number, digit: FukumenzanDigit) => void;
  /**
   * 落とし先を探す範囲。渡さなければ画面全体から探す。同じ式を並べる遊び方の例が、ほかの例の文字へ札を落とさないよう渡す。
   */
  dropScopeRef?: RefObject<HTMLElement | null>;
  /**
   * 押すと選びを外す範囲。渡すと、この中で式と札の列とメモの切り替えの外を押したときだけ外し、この外（プレイ画面の見出しや
   * メニュー）を押しても選びを保つ。渡さなければ、式と札の列とメモの切り替えの外のどこを押しても外す。
   */
  releaseAreaRef?: RefObject<HTMLElement | null>;
  /**
   * キーボードで受ける範囲。渡すと、この中かページ全体に向いたキーを、盤面を触れる間だけ受ける。数字キーは列の札を押したのと
   * 同じに扱い（ほかの文字に入っていて列に無い札の数字は受けない）、Backspace・Delete は選んだ文字の札を列へ戻して選びを外し、
   * Escape は選びを外す。メニューやダイアログでのキー、修飾キー付きのキー、押し続けて繰り返したキーは受けない。
   * 渡さなければキーボードでは受けない。
   */
  keyboardAreaRef?: RefObject<HTMLElement | null>;
};

/**
 * 式の文字・列の札・列の空いた所への、押す操作と札を運ぶ操作と、キーボードの操作。選んでいる間に式と札の列とメモの切り替えの外を
 * 押すと、選びを外す（`releaseAreaRef` を渡したときは、その範囲の中で押したときだけ）。
 * 押す操作は、隣の札を続けて素早く押しても押した札で受けるよう `useTouchTap` で受ける。
 * 札は押したまま動かすと運べる。運んだ後に同じ押し方から届く click は捨てる。
 */
export function useFukumenzanInput({
  puzzleState,
  interactionDisabled,
  notesMode,
  selection,
  onSelectionChange: setSelection,
  onPlaceDigit,
  onReturnDigit,
  onToggleCross,
  dropScopeRef,
  releaseAreaRef,
  keyboardAreaRef,
}: FukumenzanInputOptions) {
  const { getTapHandlers } = useTouchTap();
  const [drag, setDrag] = useState<FukumenzanCardDrag | null>(null);
  const pendingRef = useRef<PendingDrag | null>(null);
  const draggedRef = useRef(false);

  const shownSelection = interactionDisabled ? null : selection;
  const selecting = selection !== null;

  // 式と札の列とメモの切り替えの外（例では、その例の式と札の列の外）を押したら、選びを外す。`releaseAreaRef` を
  // 渡したときは、その範囲の外を押しても外さない。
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
            // 付け外しした × を札の上で見せるよう、押した文字を選ぶ。
            onToggleCross(letter, selection.digit);
            setSelection({ kind: "letter", letter });
            return;
          }
          onPlaceDigit(letter, selection.digit);
          setSelection(null);
          return;
        }
        if (selection?.kind === "letter") {
          if (selection.letter === letter) {
            setSelection(null);
            return;
          }
          const moving = puzzleState.placedDigits[selection.letter] ?? null;
          if (!notesMode && moving !== null) {
            onPlaceDigit(letter, moving);
            setSelection(null);
            return;
          }
        }
        setSelection({ kind: "letter", letter });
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
    onToggleCross,
  };

  function getCardHandlers(digit: FukumenzanDigit): FukumenzanInputHandlers {
    return getHandlers(() => pressCard(actions, digit), {
      digit,
      fromLetter: null,
    });
  }

  /** 列の空いた所。札の入った文字を選んでいれば、その札を列へ戻す。 */
  function getEmptySlotHandlers(): FukumenzanInputHandlers {
    return getHandlers(() => returnSelectedDigit(actions), null);
  }

  // キーは盤面のどこにフォーカスがあっても効かせる。クリックでボタンへフォーカスが移らないブラウザや、開いた直後のように
  // フォーカスが body にある場合も受けるため、window で受ける。
  useEffect(() => {
    if (keyboardAreaRef === undefined || interactionDisabled) return;
    const keyActions: SelectionActions = {
      selection,
      notesMode,
      puzzleState,
      setSelection,
      onPlaceDigit,
      onReturnDigit,
      onToggleCross,
    };

    function handleKeyDown(event: KeyboardEvent) {
      // メニューやダイアログはプレイ画面の外へ描かれる。そこでのキーは盤面へ流さない。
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
      // 列に無い札（ほかの文字に入っている札）は押せないので、キーでも押さなかったことにする。
      if (digit === undefined || puzzleState.placedDigits.includes(digit)) {
        return;
      }
      event.preventDefault();
      pressCard(keyActions, digit);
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
    onToggleCross,
  ]);

  return {
    selection: shownSelection,
    drag: interactionDisabled ? null : drag,
    getLetterHandlers,
    getCardHandlers,
    getEmptySlotHandlers,
  };
}

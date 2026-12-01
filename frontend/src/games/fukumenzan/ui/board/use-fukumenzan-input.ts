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
 * 候補に書くかを選べるようにする。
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

/** 選びを読み、札を入れる・戻す・候補を書く・消す手。札を押したときと、キーボードの操作とで共用する。 */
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

/**
 * 列の札を押す。文字を選んでいればその文字に入れ（メモがオンなら、その数字の候補を書くか消し、続けて書けるよう選んだままにし）、
 * 選んでいなければ札を選ぶ。
 */
function pressCard(actions: SelectionActions, digit: FukumenzanDigit) {
  const { selection, notesMode, setSelection } = actions;
  if (selection?.kind === "letter") {
    if (notesMode) {
      actions.onToggleCandidate(selection.letter, digit);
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

/**
 * 列の空いた所（ほかの文字に入っている札の場所）を押す。メモがオンで空の文字を選んでいれば、その数字の候補を書くか消す。
 * 入っている数字も候補に書け、書いた候補を消せるようにする。そうでなければ、選んだ文字の札を列へ戻す。
 */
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
  /** メモの切り替え。オンの間は、文字と札を押すと、その文字に候補を書くか消す。運ぶ操作はオンの間も札を入れる。 */
  notesMode: boolean;
  /**
   * 押して選んでいる文字か札。札と文字をどちらの順で押しても、札をその文字に入れる。メモの切り替えがオンの間は、入れる代わりに
   * その文字にその数字の候補を書くか消す。札の入った文字を選んでから列の空いた所を押すと札を列へ戻す。
   */
  selection: FukumenzanSelection;
  onSelectionChange: (selection: FukumenzanSelection) => void;
  onPlaceDigit: (letter: number, digit: FukumenzanDigit) => void;
  onReturnDigit: (letter: number) => void;
  onToggleCandidate: (letter: number, digit: FukumenzanDigit) => void;
  /**
   * メモがオフで空の文字を選んでいるときに、ほかの文字に入っている札の空いた所を押した。渡すと選びを外さずにこれを呼び、
   * 渡さなければ選びを外す（チュートリアルが、何も起きなかった手に一言を返すのに使う）。
   */
  onPressUsedSlot?: (letter: number, digit: FukumenzanDigit) => void;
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
   * キーボードで受ける範囲。渡すと、この中かページ全体に向いたキーを、盤面を触れる間だけ受ける。数字キーは列のその数字の
   * 札を押したのと同じに扱う（ほかの文字に入っている数字は、メモがオンで空の文字を選んでいるときだけ候補を書くか消し、
   * ほかのときは受けない）。Backspace・Delete は選んだ文字の札を列へ戻して選びを外し、Escape は選びを外す。メニューやダイアログでのキー、修飾キー付きのキー、押し続けて繰り返したキーは受けない。
   * 渡さなければキーボードでは受けない。
   */
  keyboardAreaRef?: RefObject<HTMLElement | null>;
};

/**
 * 式の文字・列の札・列の空いた所への、押す操作と札を運ぶ操作と、キーボードの操作。選んでいる間に式と札の列とメモの切り替えの外を
 * 押すと、選びを外す（`releaseAreaRef` を渡したときは、その範囲の中で押したときだけ）。
 * 押すだけでは札は文字から文字へ移らない。札の入った文字を選んで別の文字を押すと、選びが移るだけにする。札を移すのは、運ぶ操作と、
 * 選んだ文字の札を列へ戻す操作だけで、押し間違いで札が動かないようにする。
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
  onToggleCandidate,
  onPressUsedSlot,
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
            // 同じ数字を続けてほかの文字にも書けるよう、札を選んだままにする。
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

  /** 列の空いた所。メモがオンなら選んだ空の文字にその数字の候補を書くか消し、そうでなければ選んだ文字の札を列へ戻す。 */
  function getEmptySlotHandlers(
    digit: FukumenzanDigit,
  ): FukumenzanInputHandlers {
    return getHandlers(() => pressEmptySlot(actions, digit), null);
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
      onToggleCandidate,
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
      if (digit === undefined) {
        return;
      }
      if (!puzzleState.placedDigits.includes(digit)) {
        event.preventDefault();
        pressCard(keyActions, digit);
        return;
      }
      // 列に無い札（ほかの文字に入っている札）は、空の文字に候補を書くか消すときだけ受ける。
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

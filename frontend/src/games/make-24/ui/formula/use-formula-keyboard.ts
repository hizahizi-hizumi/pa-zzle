import { type RefObject, useEffect } from "react";

import type {
  Make24Formula,
  Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import { findMake24OperatorByKey } from "@/games/make-24/ui/board/keyboard-input";

type FormulaKeyboardInput = {
  /** キーを受ける範囲。ここの外へ描くメニューやダイアログの操作は受けない。 */
  areaRef: RefObject<HTMLElement | null>;
  formula: Make24Formula;
  interactionDisabled: boolean;
  onInsertToken: (token: Make24FormulaToken) => void;
  onTypeDigit: (digit: string) => void;
  onDeleteToken: () => void;
  onMoveCaret: (caret: number) => void;
};

const caretSteps: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

function findTokenByKey(key: string): Make24FormulaToken | null {
  if (key === "(") {
    return { kind: "open" };
  }
  if (key === ")") {
    return { kind: "close" };
  }
  const operator = findMake24OperatorByKey(key);
  return operator && { kind: "operator", operator };
}

export function useFormulaKeyboard({
  areaRef,
  formula: { caret },
  interactionDisabled,
  onInsertToken,
  onTypeDigit,
  onDeleteToken,
  onMoveCaret,
}: FormulaKeyboardInput): void {
  useEffect(() => {
    if (interactionDisabled) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      const { target, key } = event;
      const targetsArea =
        target === document.body ||
        (target instanceof Node && areaRef.current?.contains(target));
      // 記号の + と * とかっこは Shift と一緒に打つ配列があるので、Shift は除かない。
      if (!targetsArea || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }

      const step = caretSteps[key];
      if (step !== undefined) {
        event.preventDefault();
        onMoveCaret(caret + step);
        return;
      }
      if (key === "Backspace") {
        event.preventDefault();
        onDeleteToken();
        return;
      }
      if (event.repeat) {
        return;
      }
      const token = findTokenByKey(key);
      if (token) {
        event.preventDefault();
        onInsertToken(token);
      } else if (/^[0-9]$/.test(key)) {
        onTypeDigit(key);
      }
    }

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [
    areaRef,
    caret,
    interactionDisabled,
    onInsertToken,
    onTypeDigit,
    onDeleteToken,
    onMoveCaret,
  ]);
}

import { type RefObject, useEffect } from "react";

import type { Make24FormulaInput } from "@/games/make-24/play/formula-writing";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import { findFormulaSymbolByKey } from "@/games/make-24/ui/board/formula-keys";

type FormulaKeyboardInput = {
  /** キーを受ける範囲。ここの外へ描くメニューやダイアログの操作は受けない。 */
  areaRef: RefObject<HTMLElement | null>;
  formula: Make24Formula;
  interactionDisabled: boolean;
  onInput: (input: Make24FormulaInput) => void;
};

const caretSteps: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
};

export function useFormulaKeyboard({
  areaRef,
  formula: { caret },
  interactionDisabled,
  onInput,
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
        onInput({ type: "move-caret", caret: caret + step });
        return;
      }
      if (key === "Backspace") {
        event.preventDefault();
        onInput({ type: "delete" });
        return;
      }
      if (event.repeat) {
        return;
      }
      const token = findFormulaSymbolByKey(key);
      if (token) {
        event.preventDefault();
        onInput({ type: "insert", token });
      } else if (/^[0-9]$/.test(key)) {
        onInput({ type: "type-digit", digit: key });
      }
    }

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [areaRef, caret, interactionDisabled, onInput]);
}

import { type RefObject, useEffect } from "react";

import type { Make24FormulaInput } from "@/games/make-24/play/formula-writing";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import { findFormulaInputByKey } from "@/games/make-24/ui/board/formula-keys";

type FormulaKeyboardInput = {
  /** キーを受ける範囲。ここの外へ描くメニューやダイアログの操作は受けない。 */
  areaRef: RefObject<HTMLElement | null>;
  formula: Make24Formula;
  interactionDisabled: boolean;
  onInput: (input: Make24FormulaInput) => void;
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
      const { target } = event;
      const targetsArea =
        target === document.body ||
        (target instanceof Node && areaRef.current?.contains(target));
      const input = targetsArea ? findFormulaInputByKey(event, caret) : null;
      if (input) {
        event.preventDefault();
        onInput(input);
      }
    }

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
  }, [areaRef, caret, interactionDisabled, onInput]);
}

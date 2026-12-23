import { useEffect } from "react";

const CLEARED_FORMULA_HOLD_MS = 1_200;

/** できた式を読む間を置いてから、結果へ進む。 */
export function useFormulaClearHold(
  active: boolean,
  onComplete: () => void,
): void {
  useEffect(() => {
    if (!active) {
      return;
    }
    const timer = setTimeout(onComplete, CLEARED_FORMULA_HOLD_MS);
    return () => clearTimeout(timer);
  }, [active, onComplete]);
}

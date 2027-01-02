import { useEffect } from "react";

const CLEARED_COIN_HOLD_MS = 1_400;

/** そろった4つの熟語を読む間を置いてから、結果へ進む。 */
export function useClearHold(active: boolean, onComplete: () => void): void {
  useEffect(() => {
    if (!active) {
      return;
    }
    const timer = window.setTimeout(onComplete, CLEARED_COIN_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [active, onComplete]);
}

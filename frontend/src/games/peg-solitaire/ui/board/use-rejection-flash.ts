import { useLayoutEffect, useState } from "react";

import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import { prefersReducedMotion } from "@/lib/motion";

const REJECTION_FLASH_MS = 240;

/** 動きを減らす設定では、跳べない穴を押しても選んだペグを揺らさないので、短い間だけ色を変えるペグの穴を返す。 */
export function useRejectionFlash(
  operation: PegSolitaireOperation | null,
): number | null {
  const [flashingHoleIndex, setFlashingHoleIndex] = useState<number | null>(
    null,
  );

  useLayoutEffect(() => {
    if (operation?.type !== "rejected" || !prefersReducedMotion()) {
      return;
    }
    setFlashingHoleIndex(operation.from);
    const timer = window.setTimeout(
      () => setFlashingHoleIndex(null),
      REJECTION_FLASH_MS,
    );
    return () => {
      window.clearTimeout(timer);
      setFlashingHoleIndex(null);
    };
  }, [operation]);

  return flashingHoleIndex;
}

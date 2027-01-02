import { useLayoutEffect, useState } from "react";

import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import { prefersReducedMotion } from "@/lib/motion";

export const REJECTION_FLASH_MS = 240;

function findRefusingHole(
  operation: PegSolitaireOperation | null,
): number | null {
  switch (operation?.type) {
    case "rejected":
      return operation.to;
    case "returned":
      return operation.refusedBy;
    default:
      return null;
  }
}

/** 動きを減らす設定ではペグを揺らさないので、短い間だけ印を付ける、跳べなかった先の穴を返す。 */
export function useRejectionFlash(
  operation: PegSolitaireOperation | null,
): number | null {
  const [flashingHoleIndex, setFlashingHoleIndex] = useState<number | null>(
    null,
  );

  useLayoutEffect(() => {
    const refusingHoleIndex = findRefusingHole(operation);
    if (refusingHoleIndex === null || !prefersReducedMotion()) {
      return;
    }
    setFlashingHoleIndex(refusingHoleIndex);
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

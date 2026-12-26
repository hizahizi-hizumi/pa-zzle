import { useEffect } from "react";

import { CLEAR_ANIMATION_MS } from "@/games/packing-puzzle/ui/board/clear/clear-timing";

/** クリアしてから、詰め終わった盤面を見せ終えたことを知らせる。 */
export function useClearHold(
  clearing: boolean,
  onComplete: (() => void) | undefined,
): void {
  useEffect(() => {
    if (!clearing) {
      return;
    }
    const timer = window.setTimeout(() => onComplete?.(), CLEAR_ANIMATION_MS);
    return () => window.clearTimeout(timer);
  }, [clearing, onComplete]);
}

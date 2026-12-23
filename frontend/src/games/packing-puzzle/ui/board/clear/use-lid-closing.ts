import { useEffect, useState } from "react";

import {
  CLEAR_ANIMATION_MS,
  FILLED_TIN_HOLD_MS,
} from "@/games/packing-puzzle/ui/board/clear/clear-timing";

/** クリアしてからの蓋の進み。動きの終わりの通知を待たず、時刻だけで進める。 */
export function useLidClosing(
  clearing: boolean,
  onComplete: (() => void) | undefined,
): boolean {
  const [lidShown, setLidShown] = useState(false);

  useEffect(() => {
    if (!clearing) {
      return;
    }
    const lidTimer = window.setTimeout(
      () => setLidShown(true),
      FILLED_TIN_HOLD_MS,
    );
    const completeTimer = window.setTimeout(
      () => onComplete?.(),
      CLEAR_ANIMATION_MS,
    );
    return () => {
      window.clearTimeout(lidTimer);
      window.clearTimeout(completeTimer);
      setLidShown(false);
    };
  }, [clearing, onComplete]);

  return clearing && lidShown;
}

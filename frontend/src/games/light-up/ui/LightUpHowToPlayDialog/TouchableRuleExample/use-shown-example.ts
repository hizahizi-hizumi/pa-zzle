import { useEffect, useState } from "react";

import { VIOLATION_MARK_DELAY_MS } from "@/games/light-up/ui/board/violation-mark-timing";
import {
  hasLightUpExampleDelayedMarkAppeared,
  type LightUpExampleBoard,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";

/**
 * 盤面は違反の赤とちょうどの数字の薄さを出すときだけ `VIOLATION_MARK_DELAY_MS` 待つので、
 * 判定の言葉に使う姿も同じだけ待って替え、言葉と盤面の印をそろえる。
 */
export function useShownExample(
  example: LightUpExampleBoard,
): LightUpExampleBoard {
  const [shown, setShown] = useState(example);

  useEffect(() => {
    if (shown === example) {
      return;
    }
    if (!hasLightUpExampleDelayedMarkAppeared(shown, example)) {
      setShown(example);
      return;
    }
    const timer = window.setTimeout(
      () => setShown(example),
      VIOLATION_MARK_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [example, shown]);

  return shown;
}

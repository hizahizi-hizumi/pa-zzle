import { useEffect, useState } from "react";

import { STATE_MARK_DELAY_MS } from "@/games/tents/ui/board/state-mark-timing";
import {
  hasTentsExampleDelayedMarkAppeared,
  isTentsExampleSolved,
} from "@/games/tents/ui/TentsHowToPlayDialog/example-board";
import type {
  TentsFigureState,
  TentsHowToPlayExample,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";

/**
 * 盤面は赤と数字の薄さを出すときだけ `STATE_MARK_DELAY_MS` 待つので、
 * 判定の言葉に使う姿も同じだけ待って替え、言葉と盤面の印をそろえる。完成したときは、盤面が待たずに替わる。
 */
export function useShownState(
  example: TentsHowToPlayExample,
  state: TentsFigureState,
): TentsFigureState {
  const [shown, setShown] = useState(state);

  useEffect(() => {
    if (shown === state) {
      return;
    }
    if (
      isTentsExampleSolved(example, state) ||
      !hasTentsExampleDelayedMarkAppeared(example, shown, state)
    ) {
      setShown(state);
      return;
    }
    const timer = window.setTimeout(() => setShown(state), STATE_MARK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [example, state, shown]);

  return shown;
}

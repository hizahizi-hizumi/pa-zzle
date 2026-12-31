import { useEffect, useState } from "react";
import { hasLoopPuzzleDelayedMarkAppeared } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/example-board";
import type { LoopPuzzleFigureState } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { STATE_MARK_DELAY_MS } from "@/games/violation-mark-timing";

/** 盤面が印を出すときだけ `STATE_MARK_DELAY_MS` 待つので、判定の言葉に使う姿も同じだけ待って替え、言葉と印をそろえる。 */
export function useShownFigure({
  board,
  edgeStates,
}: LoopPuzzleFigureState): LoopPuzzleFigureState {
  const [shown, setShown] = useState({ board, edgeStates });

  useEffect(() => {
    if (shown.edgeStates === edgeStates) {
      return;
    }
    const next = { board, edgeStates };
    if (!hasLoopPuzzleDelayedMarkAppeared(shown, next)) {
      setShown(next);
      return;
    }
    const timer = window.setTimeout(() => setShown(next), STATE_MARK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [board, edgeStates, shown]);

  return shown;
}

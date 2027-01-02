import { useEffect, useState } from "react";

import { getTsumeReversiPassedSide } from "@/games/tsume-reversi/session/session";
import type { TsumeReversiUntimedPlay } from "@/games/tsume-reversi/session/untimed-play";
import { getTsumeReversiPlacementDurationMs } from "@/games/tsume-reversi/ui/board/stone-flip";

/** 最後に置いた石の動きを、休みの揺れまで見せ終えたか。 */
export function usePlacementSettled({
  session,
  operation,
}: TsumeReversiUntimedPlay): boolean {
  const [settledOperationId, setSettledOperationId] = useState<number | null>(
    null,
  );
  const passedSide = getTsumeReversiPassedSide(session);
  useEffect(() => {
    if (operation?.type !== "placed") return;

    const timer = window.setTimeout(
      () => setSettledOperationId(operation.id),
      getTsumeReversiPlacementDurationMs(operation.placement, passedSide),
    );
    return () => window.clearTimeout(timer);
  }, [operation, passedSide]);
  return operation?.type !== "placed" || operation.id === settledOperationId;
}

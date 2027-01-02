import { useEffect, useState } from "react";

import { WATER_SETTLE_MS } from "@/games/pipe-puzzle/ui/board/pipe-timing";

/** 続けて回している間は前の向きを返し、手が止まってから今の向きに替わる。 */
export function useSettledTurns(turns: readonly number[]): readonly number[] {
  const [settledTurns, setSettledTurns] = useState(turns);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setSettledTurns(turns),
      WATER_SETTLE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [turns]);

  return settledTurns;
}

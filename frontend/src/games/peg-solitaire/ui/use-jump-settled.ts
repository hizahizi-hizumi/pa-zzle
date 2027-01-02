import { useEffect, useState } from "react";

import type { PegSolitairePegs } from "@/games/peg-solitaire/puzzle/board";
import { JUMP_END_MS } from "@/games/peg-solitaire/ui/board/jump-timing";
import { prefersReducedMotion } from "@/lib/motion";

/** `ended` になった手の動きが終わったか。終わりの知らせを、盤のペグの動きと色の変化に合わせて出すために使う。 */
export function useJumpSettled(
  ended: boolean,
  pegs: PegSolitairePegs,
): boolean {
  const [settledPegs, setSettledPegs] = useState<PegSolitairePegs | null>(null);

  useEffect(() => {
    if (!ended) {
      return;
    }
    const timer = window.setTimeout(
      () => setSettledPegs(pegs),
      prefersReducedMotion() ? 0 : JUMP_END_MS,
    );
    return () => window.clearTimeout(timer);
  }, [ended, pegs]);

  return ended && settledPegs === pegs;
}

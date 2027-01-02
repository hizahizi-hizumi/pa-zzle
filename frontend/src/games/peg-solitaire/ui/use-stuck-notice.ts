import { useEffect, useState } from "react";

import type { PegSolitairePegs } from "@/games/peg-solitaire/puzzle/board";
import { JUMP_END_MS } from "@/games/peg-solitaire/ui/board/jump-timing";
import { prefersReducedMotion } from "@/lib/motion";

/** 最後の手の動きが終わり、盤のペグが跳べない色に変わるのと同時に知らせる。 */
export function useStuckNotice(
  isStuck: boolean,
  pegs: PegSolitairePegs,
): boolean {
  const [noticedPegs, setNoticedPegs] = useState<PegSolitairePegs | null>(null);

  useEffect(() => {
    if (!isStuck) {
      return;
    }
    const timer = window.setTimeout(
      () => setNoticedPegs(pegs),
      prefersReducedMotion() ? 0 : JUMP_END_MS,
    );
    return () => window.clearTimeout(timer);
  }, [isStuck, pegs]);

  return isStuck && noticedPegs === pegs;
}

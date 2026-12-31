import { type RefObject, useLayoutEffect, useState } from "react";

import type { TsumeShogiRejection } from "@/games/tsume-shogi/session/session";
import {
  measureSvgUnitsPerScreenPx,
  playRefusalNudge,
  prefersReducedMotion,
} from "@/lib/motion";

const REJECTED_PIECE_FLASH_MS = 240;

export function useRejectedPieceFeedback(
  rejection: TsumeShogiRejection | null,
  container: RefObject<Element | null>,
  selectedPieceSelector: string,
): boolean {
  const [flashing, setFlashing] = useState(false);

  useLayoutEffect(() => {
    if (!rejection) return;
    if (!prefersReducedMotion()) {
      const piece = container.current?.querySelector(selectedPieceSelector);
      playRefusalNudge(piece, {
        unitsPerScreenPx: measureSvgUnitsPerScreenPx(piece),
      });
      return;
    }

    setFlashing(true);
    const timer = window.setTimeout(
      () => setFlashing(false),
      REJECTED_PIECE_FLASH_MS,
    );
    return () => {
      window.clearTimeout(timer);
      setFlashing(false);
    };
  }, [rejection, container, selectedPieceSelector]);

  return flashing;
}

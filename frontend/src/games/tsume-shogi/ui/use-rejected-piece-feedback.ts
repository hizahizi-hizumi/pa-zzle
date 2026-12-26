import { type RefObject, useLayoutEffect, useState } from "react";

import type { TsumeShogiRejection } from "@/games/tsume-shogi/session/session";
import {
  playRejectionShake,
  prefersReducedMotion,
  type RejectionShakeTiming,
} from "@/lib/motion";

const rejectedPieceShakeTiming: RejectionShakeTiming = {
  durationMs: 520,
  easing: "ease-in-out",
};

/** 隣の駒に重ならない幅に抑え、往復の回数で見えやすさを補う。 */
const rejectedPieceShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-10%)" },
  { transform: "translateX(10%)" },
  { transform: "translateX(-10%)" },
  { transform: "translateX(10%)" },
  { transform: "translateX(-5%)" },
  { transform: "translateX(0)" },
];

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
      playRejectionShake(
        container.current?.querySelector(selectedPieceSelector),
        rejectedPieceShakeKeyframes,
        rejectedPieceShakeTiming,
      );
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

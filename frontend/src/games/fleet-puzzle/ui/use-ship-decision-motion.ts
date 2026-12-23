import { type RefObject, useLayoutEffect, useRef } from "react";

import type { FleetPuzzleShipDecision } from "@/games/fleet-puzzle/play/use-ship-decision";
import { prefersReducedMotion } from "@/lib/motion";

/** 船が決まった知らせごとに、描いたばかりの要素へ動きを1回だけ付ける。 */
export function useShipDecisionMotion(
  containerRef: RefObject<HTMLElement | null>,
  decision: FleetPuzzleShipDecision | null,
  animate: (container: HTMLElement) => void,
): void {
  // 図を描き直した直後に残っている知らせでは、動きを流さない。
  const animatedDecisionIdRef = useRef(decision?.id ?? null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (
      !container ||
      !decision ||
      animatedDecisionIdRef.current === decision.id
    ) {
      return;
    }
    animatedDecisionIdRef.current = decision.id;
    if (!prefersReducedMotion()) {
      animate(container);
    }
  }, [containerRef, decision, animate]);
}

import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure";
import type { BoardView } from "@/games/bridges/ui/board/board-geometry";
import {
  playWipe,
  RULE_CLEAR_HOLD_MS,
  RULE_CLEAR_LEAD_MS,
  RULE_CLEAR_MS,
} from "@/games/rule-motion";
import { playAnimations } from "@/lib/motion";

/** 境目が通る時間が無い分を足す。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 2_000;

/** 盤の左の端から右の端まで境目を1回通し、通った所から完成の姿へ替える。 */
export function playClearWipe(
  figure: SVGSVGElement | null,
  view: BoardView,
  onFinished: () => void,
): () => void {
  const box = {
    left: view.margin,
    top: view.margin,
    width: view.board.width,
    height: view.board.height,
  };
  function wipe(part: string, disappear: boolean): Animation[] {
    const animation = playWipe(figure?.querySelector(`[${part}]`), {
      durationMs: RULE_CLEAR_MS,
      delayMs: RULE_CLEAR_LEAD_MS,
      disappear,
      box,
      referenceBox: "view-box",
    });
    return animation === null ? [] : [animation];
  }
  return playAnimations({
    animate: () => [
      ...wipe(bridgesFigureParts.lit, false),
      ...wipe(bridgesFigureParts.gridDots, true),
    ],
    completion: { type: "after-animations", holdMs: RULE_CLEAR_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });
}

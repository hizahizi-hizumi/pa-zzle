import {
  animateClearChange,
  CLEAR_HOLD_MS,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import { playAnimations } from "@/lib/motion";

/** 完成した姿を見せる範囲に付ける。中の `iceFloorMazeClearedAwayProps` を付けた物が消える。完成の後も付けたままにする。 */
export function getIceFloorMazeClearScopeProps(cleared: boolean) {
  return {
    "data-clear-scope": "",
    "data-cleared": cleared ? "" : undefined,
  };
}
export const iceFloorMazeClearScopeClassName = "group/clear";

/** 完成したら消える物に付ける。 */
export const iceFloorMazeClearedAwayProps = {
  "data-cleared-away": "",
  className: "group-data-cleared/clear:opacity-0",
} as const;

/** `slideMs` の間に駒がゴールに着くのを待ってから、壁と駒とゴールだけを残す。 */
export function playIceFloorMazeClear(
  board: Element | null,
  slideMs: number,
  onFinished: () => void,
): () => void {
  return playAnimations({
    animate() {
      const animations = Array.from(
        board
          ?.closest("[data-clear-scope]")
          ?.querySelectorAll("[data-cleared-away]") ?? [],
      ).flatMap((element) => animateClearChange(element, { opacity: 1 }, {}));
      for (const animation of animations) {
        animation.currentTime = -slideMs;
      }
      return animations;
    },
    completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });
}

import { MOTION_EASING, playAnimations } from "@/lib/motion";

const CLOTH_SPREAD_MS = 700;
const CLOTH_HOLD_MS = 600;
const CLOTH_REDUCED_MOTION_HOLD_MS = 900;

/** 輪の中の布を張ってから、完成した盤面を少し見せて結果へ進める。 */
export function playClothSpread(
  figure: SVGSVGElement | null,
  onFinished: () => void,
): () => void {
  return playAnimations({
    animate() {
      const animation = figure
        ?.querySelector("[data-cloth]")
        ?.animate?.([{ opacity: 0 }, { opacity: 1 }], {
          duration: CLOTH_SPREAD_MS,
          easing: MOTION_EASING.celebrate,
          fill: "backwards",
        });
      return animation ? [animation] : [];
    },
    completion: { type: "after-animations", holdMs: CLOTH_HOLD_MS },
    reducedMotionHoldMs: CLOTH_REDUCED_MOTION_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });
}

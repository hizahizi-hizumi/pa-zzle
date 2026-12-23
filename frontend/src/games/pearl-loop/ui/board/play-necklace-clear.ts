import { MOTION_EASING, playAnimations } from "@/lib/motion";

const PEARL_POP_MS = 320;
/** 輪を1周して全部の真珠が順に光り終えるまでの、最初と最後の真珠の間。 */
const PEARL_ROUND_MS = 700;
const CLEAR_HOLD_MS = 700;
/** 動きを減らす設定でも、完成した首飾りを見渡す時間を取る。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 2_000;

const pearlPopKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.18)", offset: 0.4 },
  { transform: "scale(1)" },
];

/** `pearlCells` の順に真珠を光らせる。 */
export function playNecklaceClear(
  figure: SVGSVGElement | null,
  pearlCells: readonly number[],
  onFinished: () => void,
): () => void {
  return playAnimations({
    animate() {
      const intervalMs = PEARL_ROUND_MS / Math.max(1, pearlCells.length - 1);
      return pearlCells.flatMap(function popPearl(cell, order) {
        const animation = figure
          ?.querySelector(`[data-pearl="${cell}"]`)
          ?.animate?.(pearlPopKeyframes, {
            duration: PEARL_POP_MS,
            delay: order * intervalMs,
            easing: MOTION_EASING.celebrate,
          });
        return animation ? [animation] : [];
      });
    },
    completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
    reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
    unanimatedHoldMs: 0,
    onFinished,
  });
}

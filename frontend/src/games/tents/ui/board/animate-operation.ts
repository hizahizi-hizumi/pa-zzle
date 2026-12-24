import type { TentsOperation } from "@/games/tents/play/use-tents-play";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type OperationMotion = {
  selector: string;
  keyframes: Keyframe[];
  durationMs: number;
};

/** テントは地面から幕が立ち上がり、草は根元から伸びる。 */
const motionByType: Partial<Record<TentsOperation["type"], OperationMotion>> = {
  "tent-pitched": {
    selector: "[data-pitched]",
    keyframes: [
      { transform: "scale(1.1, 0.35)" },
      { transform: "scale(0.94, 1.1)", offset: 0.6 },
      { transform: "scale(1, 1)" },
    ],
    durationMs: 170,
  },
  "grass-grown": {
    selector: "[data-grown]",
    keyframes: [{ transform: "scale(0.7, 0.1)" }, { transform: "scale(1, 1)" }],
    durationMs: 130,
  },
};

export function animateOperation(
  operation: TentsOperation,
  findCellElement: (cellIndex: number) => Element | undefined,
): void {
  const motion = motionByType[operation.type];
  if (!motion || prefersReducedMotion()) {
    return;
  }
  for (const cellIndex of operation.cellIndices) {
    findCellElement(cellIndex)
      ?.querySelector(motion.selector)
      ?.animate?.(motion.keyframes, {
        duration: motion.durationMs,
        easing: MOTION_EASING.enter,
      });
  }
}

import { type ReactNode, useLayoutEffect, useRef } from "react";

import { closedGardenColor } from "@/games/nurikabe/ui/board/board-colors";
import {
  getNurikabeClearWaveStaggerMs,
  NURIKABE_CLEAR_WAVE_DURATION_MS,
  NURIKABE_CLEAR_WAVE_PEAK_OFFSET,
} from "@/games/nurikabe/ui/board/clear/clear-wave-timing";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NurikabeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_HOLD_MS = 700;
/** 動きを減らす設定では、光が渡る時間が無い分、解き終えた盤面を長く見せる。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 1_500;

/** 庭と同じ明るさまで上げると壁が切れて見えるので、壁の濃さが残る光にする。 */
const seaWaveKeyframes: Keyframe[] = [
  { backgroundColor: "transparent" },
  {
    backgroundColor:
      "color-mix(in oklab, var(--play-ground-color) 28%, transparent)",
    offset: NURIKABE_CLEAR_WAVE_PEAK_OFFSET,
  },
  { backgroundColor: "transparent" },
];

const gardenKeyframes: Keyframe[] = [
  { fill: closedGardenColor },
  { fill: "var(--play-touch)" },
];

/** 最後に塗ったマスから壁をたどって光を渡らせ、光が届いた庭から白く照らす。 */
export function NurikabeClearAnimation({
  active,
  onComplete,
  children,
}: NurikabeClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const seaElements = Array.from(
          containerRef.current?.querySelectorAll<HTMLElement>(
            "[data-clear-wave-step]",
          ) ?? [],
        );
        const staggerMs = getNurikabeClearWaveStaggerMs(
          Math.max(
            0,
            ...seaElements.map(({ dataset }) => Number(dataset.clearWaveStep)),
          ),
        );
        const gardenElements = Array.from(
          containerRef.current?.querySelectorAll<SVGElement>(
            "[data-clear-garden-step]",
          ) ?? [],
        );
        return [
          ...seaElements.flatMap(
            (element) =>
              element.animate?.(seaWaveKeyframes, {
                duration: NURIKABE_CLEAR_WAVE_DURATION_MS,
                delay: Number(element.dataset.clearWaveStep) * staggerMs,
                easing: MOTION_EASING.celebrate,
              }) ?? [],
          ),
          ...gardenElements.flatMap(
            (element) =>
              element.animate?.(gardenKeyframes, {
                duration: NURIKABE_CLEAR_WAVE_DURATION_MS,
                delay: Number(element.dataset.clearGardenStep) * staggerMs,
                easing: MOTION_EASING.standard,
                fill: "backwards",
              }) ?? [],
          ),
        ];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}

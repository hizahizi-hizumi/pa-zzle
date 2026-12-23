import { type ReactNode, useLayoutEffect, useRef } from "react";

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
/** 動きを減らす設定では、光が渡る時間が無い分、花の咲いた庭を長く見せる。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 1_500;

const seaWaveKeyframes: Keyframe[] = [
  { backgroundColor: "transparent" },
  {
    backgroundColor: "var(--nurikabe-raked-crest)",
    offset: NURIKABE_CLEAR_WAVE_PEAK_OFFSET,
  },
  { backgroundColor: "var(--nurikabe-raked-lit)" },
];

const bloomKeyframes: Keyframe[] = [
  { transform: "scale(0)", opacity: 0 },
  { transform: "scale(1.25)", opacity: 1, offset: 0.6 },
  { transform: "scale(1)", opacity: 1 },
];

export function NurikabeClearAnimation({
  active,
  onComplete,
  children,
}: NurikabeClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 描画の後に始めると、光が届く前の姿に戻すまでの間、完成した姿が一瞬見える。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const container = containerRef.current;
        const seaElements = Array.from(
          container?.querySelectorAll<HTMLElement>("[data-clear-wave-step]") ??
            [],
        );
        const bloomElements = Array.from(
          container?.querySelectorAll<SVGElement>("[data-bloom-step]") ?? [],
        );
        const staggerMs = getNurikabeClearWaveStaggerMs(
          Math.max(
            0,
            ...seaElements.map(({ dataset }) => Number(dataset.clearWaveStep)),
          ),
        );

        function animateAtStep(
          element: Element,
          keyframes: Keyframe[],
          step: number,
        ) {
          return (
            element.animate?.(keyframes, {
              duration: NURIKABE_CLEAR_WAVE_DURATION_MS,
              delay: step * staggerMs,
              easing: MOTION_EASING.celebrate,
              // 盤面は完成した姿で描くので、光が届くまでは解いている間の姿に留める。
              fill: "backwards",
            }) ?? []
          );
        }

        return [
          ...seaElements.flatMap((element) =>
            animateAtStep(
              element,
              seaWaveKeyframes,
              Number(element.dataset.clearWaveStep),
            ),
          ),
          ...bloomElements.flatMap((element) =>
            animateAtStep(
              element,
              bloomKeyframes,
              Number(element.dataset.bloomStep),
            ),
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

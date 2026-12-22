import { type ReactNode, useEffect, useRef } from "react";

import {
  getNurikabeClearWaveStaggerMs,
  NURIKABE_CLEAR_WAVE_DURATION_MS,
  NURIKABE_CLEAR_WAVE_PEAK_OFFSET,
} from "@/games/nurikabe/ui/board/clear/clear-wave-timing";
import { useWorld } from "@/games/nurikabe/ui/prototype/world";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NurikabeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const waveCellSelector = "[data-clear-wave-step]";

const CLEAR_HOLD_MS = 450;
/** 動きを減らす設定では、波が渡る時間が無い分、水が満ちた盤面を長く見せる。 */
const REDUCED_MOTION_CLEAR_HOLD_MS = 1_500;

// filter で光らせると、海のマスごとに別の層で描かれて罫の上まで塗った縁がずれ、間に罫が見えるので、色だけを動かす。
const clearWaveKeyframes: Keyframe[] = [
  { backgroundColor: "var(--nurikabe-ink)" },
  {
    backgroundColor: "var(--nurikabe-sea-crest)",
    offset: NURIKABE_CLEAR_WAVE_PEAK_OFFSET,
  },
  { backgroundColor: "var(--nurikabe-sea)" },
];

function getWaveStep(element: HTMLElement): number {
  return Number(element.dataset.clearWaveStep ?? 0);
}

export function NurikabeClearAnimation({
  active,
  onComplete,
  children,
}: NurikabeClearAnimationProps) {
  const world = useWorld();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const cellElements = Array.from(
          containerRef.current?.querySelectorAll<HTMLElement>(
            waveCellSelector,
          ) ?? [],
        );
        const staggerMs = getNurikabeClearWaveStaggerMs(
          Math.max(0, ...cellElements.map(getWaveStep)),
        );
        return cellElements.flatMap(function animateCell(element) {
          return (
            element.animate?.(clearWaveKeyframes, {
              duration: NURIKABE_CLEAR_WAVE_DURATION_MS,
              delay: getWaveStep(element) * staggerMs,
              easing: MOTION_EASING.celebrate,
              // 盤面は解き終えた水の色で描くので、波が届くまでは墨の色に留める。
              fill: "backwards",
            }) ?? []
          );
        });
      },
      completion: {
        type: "after-animations",
        holdMs: world === "now" ? CLEAR_HOLD_MS : 2_000,
      },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      unanimatedHoldMs: world === "now" ? 0 : 2_000,
      onFinished: onComplete,
    });
  }, [active, onComplete, world]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}

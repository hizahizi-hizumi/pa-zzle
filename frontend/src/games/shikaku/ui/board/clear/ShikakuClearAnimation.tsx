import { type ReactNode, useEffect, useRef } from "react";

import { flashedFaceColor } from "@/games/shikaku/ui/board/board-colors";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type ShikakuClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 最後の四角が引かれるのを見せてから、光らせ始める。 */
const CLEAR_START_MS = 260;
const CLEAR_STEP_INTERVAL_MS = 150;
const CLEAR_LIGHT_DURATION_MS = 260;
/** 最後の段を光らせてから、仕上げの和音を鳴らすまでの間。 */
const CLEAR_CHORD_DELAY_MS = 240;
const CLEAR_HOLD_MS = 1_000;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

/** 段の四角を光らせ始める時刻。段の音はここに合わせる。 */
export function getClearStepLightMs(step: number): number {
  return CLEAR_START_MS + step * CLEAR_STEP_INTERVAL_MS;
}

/** 仕上げの和音を鳴らす時刻。 */
export function getClearFinishOffsetMs(stepCount: number): number {
  return getClearStepLightMs(Math.max(1, stepCount) - 1) + CLEAR_CHORD_DELAY_MS;
}

const flashKeyframes: Keyframe[] = [
  { fill: "var(--play-own-color)" },
  { fill: flashedFaceColor },
  { fill: "var(--play-own-color)" },
];

function animateSteps(container: HTMLElement): Animation[] {
  return Array.from(container.querySelectorAll("[data-clear-step]")).flatMap(
    (face) =>
      face.animate?.(flashKeyframes, {
        delay: getClearStepLightMs(
          Number(face.getAttribute("data-clear-step")),
        ),
        duration: CLEAR_LIGHT_DURATION_MS,
        easing: MOTION_EASING.standard,
      }) ?? [],
  );
}

/** 左上の四角から段ごとに、面を少し明るく光らせて結果へ進める。 */
export function ShikakuClearAnimation({
  active,
  onComplete,
  children,
}: ShikakuClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    const container = containerRef.current;
    return playAnimations({
      animate() {
        return container ? animateSteps(container) : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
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

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };

import { type ReactNode, useLayoutEffect, useRef } from "react";

import { blueprintColors } from "@/games/light-up/ui/blueprint-colors";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type LightUpClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_STEP_INTERVAL_MS = 260;
const CLEAR_STEP_DURATION_MS = 520;
const CLEAR_STEP_PEAK_OFFSET = 0.3;
/** 段の中で、映した床が白くなり切るまでの時間。段の音はここに合わせる。 */
export const CLEAR_STEP_PEAK_MS =
  CLEAR_STEP_DURATION_MS * CLEAR_STEP_PEAK_OFFSET;
/** 段の動きが終わってから結果へ進むまでの長さ。仕上げの和音（0.8秒）は、この間に鳴り終わる。 */
const CLEAR_HOLD_MS = 870;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

export function getClearStepOffsetMs(step: number): number {
  return step * CLEAR_STEP_INTERVAL_MS;
}

/** 最後の段の床が白くなった後、仕上げの和音を鳴らす時刻。 */
export function getClearChordOffsetMs(stepCount: number): number {
  return (
    getClearStepOffsetMs(Math.max(0, stepCount - 1)) +
    CLEAR_STEP_DURATION_MS * 0.6
  );
}

// 動きは終わった後に残さない。最後の姿は、完成した盤面（`data-completed`）の見た目と同じにする。
const stepKeyframesByPart = {
  camera: [
    { transform: "scale(1)" },
    { transform: "scale(1.14)", offset: CLEAR_STEP_PEAK_OFFSET },
    { transform: "scale(1)" },
  ],
  sight: [{ opacity: 1 }, { opacity: 0 }],
  floor: [
    { backgroundColor: blueprintColors["covered-floor"] },
    {
      backgroundColor: blueprintColors["completed-floor"],
      offset: CLEAR_STEP_PEAK_OFFSET,
    },
    { backgroundColor: blueprintColors["completed-floor"] },
  ],
} as const satisfies Record<string, Keyframe[]>;

function animateSteps(container: HTMLElement): Animation[] {
  return Object.entries(stepKeyframesByPart).flatMap(function animatePart([
    part,
    keyframes,
  ]) {
    return Array.from(
      container.querySelectorAll(
        `[data-clear-part="${part}"][data-clear-step]`,
      ),
    ).flatMap(function animateStep(element) {
      return (
        element.animate?.([...keyframes], {
          duration: CLEAR_STEP_DURATION_MS,
          delay: getClearStepOffsetMs(
            Number(element.getAttribute("data-clear-step")),
          ),
          easing: MOTION_EASING.celebrate,
          // 最後に置いたカメラの置く動きを、段を待つ間に上書きしない。
          fill: part === "camera" ? "none" : "backwards",
        }) ?? []
      );
    });
  });
}

/** 映した床を上のカメラから段ごとに白くし、結果へ進める。 */
export function LightUpClearAnimation({
  active,
  onComplete,
  children,
}: LightUpClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 完成した姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    const container = containerRef.current;
    return playAnimations({
      animate: () => (container ? animateSteps(container) : []),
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

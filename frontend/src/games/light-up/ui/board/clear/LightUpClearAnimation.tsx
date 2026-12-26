import { type ReactNode, useLayoutEffect, useRef } from "react";

import { blueprintColors } from "@/games/light-up/ui/blueprint-colors";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type LightUpClearAnimationProps = {
  active: boolean;
  stepCount: number;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_STEP_INTERVAL_MS = 260;
const CLEAR_STEP_DURATION_MS = 520;
const CLEAR_STEP_PEAK_OFFSET = 0.3;
/** 段の中で、カメラのランプが点き切るまでの時間。段の音はここに合わせる。 */
export const CLEAR_STEP_PEAK_MS =
  CLEAR_STEP_DURATION_MS * CLEAR_STEP_PEAK_OFFSET;
const CLEAR_FINISH_DURATION_MS = 760;
const CLEAR_HOLD_MS = 320;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

export function getClearStepOffsetMs(step: number): number {
  return step * CLEAR_STEP_INTERVAL_MS;
}

/** 最後の段のランプが点き切った後、壁の線が緑に変わる仕上げを始める時刻。 */
export function getClearFinishOffsetMs(stepCount: number): number {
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
  lamp: [
    { opacity: 0 },
    { opacity: 1, offset: CLEAR_STEP_PEAK_OFFSET },
    { opacity: 1 },
  ],
  sight: [{ opacity: 1 }, { opacity: 0 }],
  floor: [
    { backgroundColor: blueprintColors["covered-floor"] },
    {
      backgroundColor: blueprintColors["wall-line"],
      offset: CLEAR_STEP_PEAK_OFFSET,
    },
    { backgroundColor: blueprintColors["completed-floor"] },
  ],
} as const satisfies Record<string, Keyframe[]>;

const finishKeyframes: Keyframe[] = [
  {
    stroke: blueprintColors["wall-line"],
    strokeWidth: "var(--light-up-wall-line-width)",
  },
  {
    stroke: blueprintColors["online-lamp"],
    strokeWidth: "calc(var(--light-up-wall-line-width) * 1.5)",
    offset: 0.4,
  },
  {
    stroke: blueprintColors["online-lamp"],
    strokeWidth: "var(--light-up-wall-line-width)",
  },
];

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

/** カメラのランプを上の行から段ごとに点け、最後に壁の線を緑に変えて結果へ進める。 */
export function LightUpClearAnimation({
  active,
  stepCount,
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
      animate() {
        if (!container) {
          return [];
        }
        const finish = container
          .querySelector('[data-clear-part="wall"]')
          ?.animate?.(finishKeyframes, {
            duration: CLEAR_FINISH_DURATION_MS,
            delay: getClearFinishOffsetMs(stepCount),
            easing: MOTION_EASING.celebrate,
            fill: "backwards",
          });
        return [...animateSteps(container), ...(finish ? [finish] : [])];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, stepCount, onComplete]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };

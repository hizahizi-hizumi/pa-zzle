import { type ReactNode, useLayoutEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type ShikakuClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 最後の四角が引かれるのを見せてから、照らし始める。 */
const CLEAR_START_MS = 260;
const CLEAR_STEP_INTERVAL_MS = 150;
const CLEAR_LIGHT_DURATION_MS = 260;
/** 最後の段を照らしてから、仕上げの和音を鳴らすまでの間。 */
const CLEAR_CHORD_DELAY_MS = 240;
const CLEAR_HOLD_MS = 1_000;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

/** 段の四角を照らす時刻。段の音はここに合わせる。 */
export function getClearStepLightMs(step: number): number {
  return CLEAR_START_MS + step * CLEAR_STEP_INTERVAL_MS;
}

/** 仕上げの和音を鳴らす時刻。 */
export function getClearFinishOffsetMs(stepCount: number): number {
  return getClearStepLightMs(Math.max(1, stepCount) - 1) + CLEAR_CHORD_DELAY_MS;
}

// 動きは終わった後に残さない。最後の姿は、完成した盤面の見た目と同じにする。
const keyframesByPart = {
  face: [{ fill: "var(--play-own-color)" }, { fill: "var(--play-touch)" }],
  clue: [{ fill: "var(--play-touch)" }, { fill: "var(--play-own-color)" }],
} as const satisfies Record<string, Keyframe[]>;

function animateSteps(container: HTMLElement): Animation[] {
  return Object.entries(keyframesByPart).flatMap(([part, keyframes]) =>
    Array.from(
      container.querySelectorAll(
        `[data-clear-part="${part}"][data-clear-step]`,
      ),
    ).flatMap(
      (element) =>
        element.animate?.([...keyframes], {
          delay: getClearStepLightMs(
            Number(element.getAttribute("data-clear-step")),
          ),
          duration: CLEAR_LIGHT_DURATION_MS,
          easing: MOTION_EASING.standard,
          fill: "backwards",
        }) ?? [],
    ),
  );
}

/** 左上の四角から段ごとに、濃い面を白く照らして結果へ進める。 */
export function ShikakuClearAnimation({
  active,
  onComplete,
  children,
}: ShikakuClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 完成した姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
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

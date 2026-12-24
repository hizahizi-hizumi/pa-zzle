import { type ReactNode, useLayoutEffect, useRef } from "react";

import { getClearFinishOffsetMs } from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type FleetPuzzleClearAnimationProps = {
  active: boolean;
  stepCount: number;
  onComplete: () => void;
  children: ReactNode;
};

const CHART_FADE_DURATION_MS = 700;
const MIST_CLEAR_DURATION_MS = 420;
const SHIP_STEP_DURATION_MS = 620;
const SHIP_STEP_PEAK_OFFSET = 0.3;
/** 段の中で、船が波に持ち上がり切るまでの時間。段の音はここに合わせる。 */
export const CLEAR_STEP_PEAK_MS = SHIP_STEP_DURATION_MS * SHIP_STEP_PEAK_OFFSET;
const SUNLIGHT_DURATION_MS = 700;
const CLEAR_HOLD_MS = 260;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

type ClearPart = {
  keyframes: Keyframe[];
  durationMs: number;
  easing: string;
};

// 動きは終わった後に残さない。最後の姿は、霧も海図の線も無い完成した盤面と同じにする。
const partMotions = {
  chart: {
    keyframes: [{ opacity: 1 }, { opacity: 0 }],
    durationMs: CHART_FADE_DURATION_MS,
    easing: MOTION_EASING.standard,
  },
  mist: {
    keyframes: [{ opacity: 1 }, { opacity: 0 }],
    durationMs: MIST_CLEAR_DURATION_MS,
    easing: MOTION_EASING.standard,
  },
  "open-sea": {
    keyframes: [{ opacity: 0 }, { opacity: 1 }],
    durationMs: CHART_FADE_DURATION_MS,
    easing: MOTION_EASING.standard,
  },
  ship: {
    keyframes: [
      { transform: "scale(1)" },
      { transform: "scale(1.12)", offset: SHIP_STEP_PEAK_OFFSET },
      { transform: "scale(1)" },
    ],
    durationMs: SHIP_STEP_DURATION_MS,
    easing: MOTION_EASING.celebrate,
  },
  wake: {
    keyframes: [
      { opacity: 0, strokeWidth: "0.1" },
      { opacity: 0.9, strokeWidth: "0.2", offset: 0.2 },
      { opacity: 0, strokeWidth: "0.9" },
    ],
    durationMs: SHIP_STEP_DURATION_MS,
    easing: MOTION_EASING.enter,
  },
} as const satisfies Record<string, ClearPart>;

const sunlightKeyframes: Keyframe[] = [
  { opacity: 0.55, transform: "translateX(-100%)" },
  { opacity: 0.55, transform: "translateX(230%)" },
];

function animateParts(container: HTMLElement, stepCount: number): Animation[] {
  const parts = Object.entries(partMotions).flatMap(function animatePart([
    part,
    { keyframes, durationMs, easing },
  ]) {
    return Array.from(
      container.querySelectorAll(`[data-clear-part="${part}"]`),
    ).flatMap(
      (element) =>
        element.animate?.([...keyframes], {
          duration: durationMs,
          delay: Number(element.getAttribute("data-clear-offset") ?? 0),
          easing,
          fill: "backwards",
        }) ?? [],
    );
  });
  const sunlight = container
    .querySelector('[data-clear-part="sunlight"]')
    ?.animate?.(sunlightKeyframes, {
      duration: SUNLIGHT_DURATION_MS,
      delay: getClearFinishOffsetMs(stepCount),
      easing: MOTION_EASING.standard,
    });
  return sunlight ? [...parts, sunlight] : parts;
}

/** 最後に手を入れた所から霧がマスごとに晴れてひと続きの海になり、近い船から段ごとに波に揺れて、最後に朝日が海を渡る。 */
export function FleetPuzzleClearAnimation({
  active,
  stepCount,
  onComplete,
  children,
}: FleetPuzzleClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 完成した姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }
    const container = containerRef.current;
    return playAnimations({
      animate: () => (container ? animateParts(container, stepCount) : []),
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

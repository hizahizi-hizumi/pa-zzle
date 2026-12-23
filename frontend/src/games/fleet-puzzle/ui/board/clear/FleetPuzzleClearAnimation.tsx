import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  getClearFinishOffsetMs,
  getClearStepOffsetMs,
  type MistOpeningFrame,
} from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type FleetPuzzleClearAnimationProps = {
  active: boolean;
  stepCount: number;
  onComplete: () => void;
  children: ReactNode;
};

const CHART_FADE_DURATION_MS = 700;
const OPEN_SEA_GLINT_DURATION_MS = 260;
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
  "open-sea": {
    keyframes: [{ opacity: 0 }, { opacity: 1 }],
    durationMs: OPEN_SEA_GLINT_DURATION_MS,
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

/** 霧を敷いたまま、海の色の切れ間を時間割りどおりに広げ、霧と海図の線がどちらも消えるまで見せる。 */
function animateMistOpening(
  container: HTMLElement,
  stepCount: number,
): Animation[] {
  const durationMs = Math.max(
    getClearStepOffsetMs(Math.max(0, stepCount - 1)),
    CHART_FADE_DURATION_MS,
  );
  const mist = container
    .querySelector('[data-clear-part="mist"]')
    ?.animate?.([{ opacity: 1 }, { opacity: 1 }], durationMs);
  const openingElement = container.querySelector(
    '[data-clear-part="mist-opening"]',
  );
  const frames: readonly MistOpeningFrame[] = JSON.parse(
    openingElement?.getAttribute("data-clear-frames") ?? "[]",
  );
  const finalRadius = frames.at(-1)?.radius ?? 0;
  const opening = openingElement?.animate?.(
    [
      ...frames.map(({ offsetMs, radius }) => ({
        opacity: 1,
        transform: `scale(${radius})`,
        offset: offsetMs / durationMs,
      })),
      { opacity: 1, transform: `scale(${finalRadius})`, offset: 1 },
    ],
    durationMs,
  );
  return [mist, opening].filter((animation) => animation !== undefined);
}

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
  return [
    ...parts,
    ...animateMistOpening(container, stepCount),
    ...(sunlight ? [sunlight] : []),
  ];
}

/** 最後に手を入れた所から霧の切れ間が広がってひと続きの海になり、切れ間の通り過ぎた船が段ごとに波に揺れて、最後に朝日が海を渡る。 */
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

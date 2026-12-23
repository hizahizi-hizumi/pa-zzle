import { type ReactNode, useLayoutEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type ShikakuClearAnimationProps = {
  active: boolean;
  stepCount: number;
  onComplete: () => void;
  children: ReactNode;
};

/** 最後の部屋ができるのを見せてから、家を宵に沈める。 */
const CLEAR_START_MS = 260;
const CLEAR_DUSK_DURATION_MS = 260;
const CLEAR_STEP_INTERVAL_MS = 150;
const CLEAR_LIGHT_DURATION_MS = 90;
const CLEAR_GLOW_DURATION_MS = 360;
/** 最後の明かりがともり切るのを待つ時間。 */
const CLEAR_WALL_DELAY_MS = 240;
const CLEAR_WALL_DURATION_MS = 420;
const CLEAR_HOLD_MS = 700;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

/** 沈み切ってから最初の明かりまで、宵のまま置く間を残す。 */
const DUSK_SETTLED_OFFSET = 0.7;
const GLOW_PEAK_OFFSET = 0.25;
const DUSK_OPACITY = 0.62;
const GLOW_OPACITY = 0.55;

/** 段の部屋に明かりがつく時刻。段の音はここに合わせる。 */
export function getClearStepLightMs(step: number): number {
  return (
    CLEAR_START_MS + CLEAR_DUSK_DURATION_MS + step * CLEAR_STEP_INTERVAL_MS
  );
}

/** 最後の段に明かりがついた後、外の壁が家を囲み始める時刻。 */
export function getClearFinishOffsetMs(stepCount: number): number {
  return getClearStepLightMs(Math.max(1, stepCount) - 1) + CLEAR_WALL_DELAY_MS;
}

type StepAnimation = {
  keyframes: Keyframe[];
  timing: KeyframeAnimationOptions;
};

// 動きは終わった後に残さない。最後の姿は、完成した盤面の見た目と同じにする。
const createStepAnimationByPart = {
  dusk(step) {
    const lightMs = getClearStepLightMs(step);
    const duration = lightMs + CLEAR_LIGHT_DURATION_MS - CLEAR_START_MS;
    return {
      keyframes: [
        { opacity: 0 },
        {
          opacity: DUSK_OPACITY,
          offset: (CLEAR_DUSK_DURATION_MS * DUSK_SETTLED_OFFSET) / duration,
        },
        {
          opacity: DUSK_OPACITY,
          offset: (lightMs - CLEAR_START_MS) / duration,
        },
        { opacity: 0 },
      ],
      timing: { delay: CLEAR_START_MS, duration },
    };
  },
  light(step) {
    return {
      keyframes: [{ opacity: 0, offset: 0 }],
      timing: {
        delay: getClearStepLightMs(step),
        duration: CLEAR_LIGHT_DURATION_MS,
        fill: "backwards",
      },
    };
  },
  glow(step) {
    return {
      keyframes: [
        { opacity: 0 },
        { opacity: GLOW_OPACITY, offset: GLOW_PEAK_OFFSET },
        { opacity: 0 },
      ],
      timing: {
        delay: getClearStepLightMs(step),
        duration: CLEAR_GLOW_DURATION_MS,
        easing: MOTION_EASING.standard,
      },
    };
  },
} as const satisfies Record<string, (step: number) => StepAnimation>;

/** 外の壁が外から閉じ始める幅。スマートフォンの左右の余白に収める。 */
const OUTER_WALL_APPROACH_PX = 5;

function createOuterWallKeyframes({ offsetWidth }: HTMLElement): Keyframe[] {
  return [
    {
      transform: `scale(${1 + (OUTER_WALL_APPROACH_PX * 2) / offsetWidth})`,
      opacity: 0,
    },
    { transform: "scale(1)", opacity: 1 },
  ];
}

function animateSteps(container: HTMLElement): Animation[] {
  return Object.entries(createStepAnimationByPart).flatMap(
    ([part, createStepAnimation]) =>
      Array.from(
        container.querySelectorAll(
          `[data-clear-part="${part}"][data-clear-step]`,
        ),
      ).flatMap((element) => {
        const { keyframes, timing } = createStepAnimation(
          Number(element.getAttribute("data-clear-step")),
        );
        return element.animate?.(keyframes, timing) ?? [];
      }),
  );
}

/** 家を宵に沈めてから、左上の部屋から段ごとに明かりをつけ、最後に外の壁で囲んで結果へ進める。 */
export function ShikakuClearAnimation({
  active,
  stepCount,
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
        if (!container) {
          return [];
        }
        const outerWall = container.querySelector<HTMLElement>(
          '[data-clear-part="outer-wall"]',
        );
        const closing = outerWall?.animate?.(
          createOuterWallKeyframes(outerWall),
          {
            duration: CLEAR_WALL_DURATION_MS,
            delay: getClearFinishOffsetMs(stepCount),
            easing: MOTION_EASING.celebrate,
            fill: "backwards",
          },
        );
        return [...animateSteps(container), ...(closing ? [closing] : [])];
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

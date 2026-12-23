import { type ReactNode, useLayoutEffect, useRef } from "react";

import { getSwellScale } from "@/games/shikaku/ui/board/board-geometry";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type ShikakuClearAnimationProps = {
  active: boolean;
  stepCount: number;
  onComplete: () => void;
  children: ReactNode;
};

/** 最後の四角が切れて包まれるのを見せてから始める。 */
const CLEAR_START_MS = 260;
const CLEAR_STEP_INTERVAL_MS = 150;
const CLEAR_STEP_DURATION_MS = 380;
const CLEAR_STEP_PEAK_OFFSET = 0.35;
const CLEAR_FINISH_DURATION_MS = 460;
const CLEAR_HOLD_MS = 560;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

/** 段の中で、包みが光り切る時刻。段の音はここに合わせる。 */
export function getClearStepPeakMs(step: number): number {
  return (
    CLEAR_START_MS +
    step * CLEAR_STEP_INTERVAL_MS +
    CLEAR_STEP_DURATION_MS * CLEAR_STEP_PEAK_OFFSET
  );
}

/** 最後の段が光り切った後、箱の縁が包みを囲み始める時刻。 */
export function getClearFinishOffsetMs(stepCount: number): number {
  return (
    CLEAR_START_MS +
    Math.max(0, stepCount - 1) * CLEAR_STEP_INTERVAL_MS +
    CLEAR_STEP_DURATION_MS * 0.7
  );
}

// 動きは終わった後に残さない。最後の姿は、完成した盤面の見た目と同じにする。
const keyframesByPart = {
  piece(element) {
    return [
      { transform: "scale(1)" },
      {
        transform: `scale(${getSwellScale(element)})`,
        offset: CLEAR_STEP_PEAK_OFFSET,
      },
      { transform: "scale(1)" },
    ];
  },
  glint() {
    return [
      { opacity: 0 },
      { opacity: 0.45, offset: CLEAR_STEP_PEAK_OFFSET },
      { opacity: 0 },
    ];
  },
} as const satisfies Record<string, (element: HTMLElement) => Keyframe[]>;

/** 縁が外から閉じ始める幅。スマートフォンの左右の余白に収める。 */
const BOX_APPROACH_PX = 5;

function createBoxKeyframes({ offsetWidth }: HTMLElement): Keyframe[] {
  return [
    {
      transform: `scale(${1 + (BOX_APPROACH_PX * 2) / offsetWidth})`,
      opacity: 0,
    },
    { transform: "scale(1)", opacity: 1 },
  ];
}

function animateParts(container: HTMLElement): Animation[] {
  return Object.entries(keyframesByPart).flatMap(([part, createKeyframes]) =>
    Array.from(
      container.querySelectorAll<HTMLElement>(
        `[data-clear-part="${part}"][data-clear-step]`,
      ),
    ).flatMap(
      (element) =>
        element.animate?.(createKeyframes(element), {
          duration: CLEAR_STEP_DURATION_MS,
          delay:
            CLEAR_START_MS +
            Number(element.getAttribute("data-clear-step")) *
              CLEAR_STEP_INTERVAL_MS,
          easing: MOTION_EASING.standard,
        }) ?? [],
    ),
  );
}

/** 包みを左上から段ごとに光らせ、最後に箱の縁で囲んで結果へ進める。 */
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
        const box = container.querySelector<HTMLElement>(
          '[data-clear-part="box"]',
        );
        const closing = box?.animate?.(createBoxKeyframes(box), {
          duration: CLEAR_FINISH_DURATION_MS,
          delay: getClearFinishOffsetMs(stepCount),
          easing: MOTION_EASING.celebrate,
          fill: "backwards",
        });
        return [...animateParts(container), ...(closing ? [closing] : [])];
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

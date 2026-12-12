import { type ReactNode, useEffect, useRef } from "react";

import { getGalleryBulbGlow } from "@/games/light-up/ui/gallery-scene-colors";
import {
  MOTION_EASING,
  playAnimations,
  prefersReducedMotion,
} from "@/lib/motion";

type LightUpClearAnimationProps = {
  active: boolean;
  /** 電球をまとめた段の数（`listLightUpClearSteps`）。 */
  stepCount: number;
  onComplete: () => void;
  children: ReactNode;
};

/**
 * 段ごとにともる電球と床。盤面のマスが `data-clear-bulb-step`・`data-clear-floor-step` に段の番号を置く。
 * 演出の間は外側に `data-clearing` を置き、電球のマスは光がほかのマスの下に隠れないよう前へ出す（`LightUpCell`）。
 */
const bulbStepAttribute = "data-clear-bulb-step";
const floorStepAttribute = "data-clear-floor-step";

/** 次の段がともり始めるまでの間。 */
const CLEAR_STEP_INTERVAL_MS = 260;
const CLEAR_STEP_DURATION_MS = 520;
const CLEAR_STEP_PEAK_OFFSET = 0.3;
/** 段の中で、電球がいちばん明るくなるまでの時間。段の音はここに合わせる。 */
export const CLEAR_STEP_PEAK_MS =
  CLEAR_STEP_DURATION_MS * CLEAR_STEP_PEAK_OFFSET;
const CLEAR_FINISH_DURATION_MS = 760;
const CLEAR_HOLD_MS = 320;
/** 動きを減らす設定で、演出の終わりの姿を見せる時間。 */
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

export function getClearStepOffsetMs(step: number): number {
  return step * CLEAR_STEP_INTERVAL_MS;
}

/** 最後の段の電球が明るくなり切った後、盤面全体が温かく照らされる仕上げを始める時刻。 */
export function getClearFinishOffsetMs(stepCount: number): number {
  return (
    getClearStepOffsetMs(Math.max(0, stepCount - 1)) +
    CLEAR_STEP_DURATION_MS * 0.6
  );
}

const bulbKeyframes: Keyframe[] = [
  {
    transform: "scale(1)",
    filter: `drop-shadow(0 0 0 ${getGalleryBulbGlow(0)})`,
  },
  {
    transform: "scale(1.28)",
    filter: `drop-shadow(0 0 10px ${getGalleryBulbGlow(1)})`,
    offset: CLEAR_STEP_PEAK_OFFSET,
  },
  {
    transform: "scale(1)",
    filter: `drop-shadow(0 0 3px ${getGalleryBulbGlow(0.6)})`,
  },
];

const floorKeyframes: Keyframe[] = [
  { filter: "brightness(1) saturate(1)" },
  { filter: "brightness(1.12) saturate(1.5)", offset: CLEAR_STEP_PEAK_OFFSET },
  { filter: "brightness(1.04) saturate(1.2)" },
];

const finishKeyframes: Keyframe[] = [
  { boxShadow: `0 0 0 0 ${getGalleryBulbGlow(0)}` },
  { boxShadow: `0 0 36px 6px ${getGalleryBulbGlow(0.75)}`, offset: 0.4 },
  { boxShadow: `0 0 18px 2px ${getGalleryBulbGlow(0.35)}` },
];

function animateSteps(
  container: HTMLElement,
  attribute: string,
  keyframes: Keyframe[],
): Animation[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(`[${attribute}]`),
  ).flatMap(function animateStep(element) {
    return (
      element.animate?.(keyframes, {
        duration: CLEAR_STEP_DURATION_MS,
        delay: getClearStepOffsetMs(Number(element.getAttribute(attribute))),
        easing: MOTION_EASING.celebrate,
        fill: "forwards",
      }) ?? []
    );
  });
}

function listFinalKeyframe(keyframes: Keyframe[]): Keyframe[] {
  return [keyframes.at(-1) ?? {}];
}

/** 動かさずに、演出の終わりの姿（電球のまわりの光・照らした床の明るさ・盤面の外周の温かい光）へその場で切り替える。 */
function showFinishedState(container: HTMLElement): Animation[] {
  const hold: KeyframeAnimationOptions = { duration: 0, fill: "forwards" };
  const steps = Array.from(
    container.querySelectorAll<HTMLElement>(
      `[${bulbStepAttribute}], [${floorStepAttribute}]`,
    ),
  ).flatMap(function holdStep(element) {
    const keyframes = element.hasAttribute(bulbStepAttribute)
      ? bulbKeyframes
      : floorKeyframes;
    return element.animate?.(listFinalKeyframe(keyframes), hold) ?? [];
  });
  const finish = container.animate?.(listFinalKeyframe(finishKeyframes), hold);
  return [...steps, ...(finish ? [finish] : [])];
}

/**
 * 展示室の電球を上の行から段ごとにともし、照らす床を明るくしてから、盤面全体を温かく照らして結果へ進める。
 * 動きを減らす設定では、動かさずに演出の終わりの姿へその場で切り替え、少し見せてから結果へ進める。
 */
export function LightUpClearAnimation({
  active,
  stepCount,
  onComplete,
  children,
}: LightUpClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    const container = containerRef.current;
    const finishedState =
      container && prefersReducedMotion() ? showFinishedState(container) : [];
    const cancel = playAnimations({
      animate() {
        if (!container) {
          return [];
        }
        const finish = container.animate?.(finishKeyframes, {
          duration: CLEAR_FINISH_DURATION_MS,
          delay: getClearFinishOffsetMs(stepCount),
          easing: MOTION_EASING.celebrate,
          fill: "forwards",
        });
        return [
          ...animateSteps(container, bulbStepAttribute, bulbKeyframes),
          ...animateSteps(container, floorStepAttribute, floorKeyframes),
          ...(finish ? [finish] : []),
        ];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
    return function cancelClear() {
      cancel();
      for (const animation of finishedState) {
        animation.cancel();
      }
    };
  }, [active, stepCount, onComplete]);

  return (
    <div
      ref={containerRef}
      data-clearing={active || undefined}
      className="size-full"
    >
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };

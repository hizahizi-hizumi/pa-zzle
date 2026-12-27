import { type ReactNode, useLayoutEffect, useRef } from "react";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type SkyscrapersClearAnimationProps = {
  active: boolean;
  citySize: number;
  onComplete: () => void;
  children: ReactNode;
};

const FIRST_STEP_OFFSET_MS = 260;
const STEP_INTERVAL_MS = 180;
const LOT_DURATION_MS = 260;
const ROOF_DURATION_MS = 520;
const CLEAR_HOLD_MS = 700;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

export function getClearStepOffsetMs(step: number): number {
  return FIRST_STEP_OFFSET_MS + step * STEP_INTERVAL_MS;
}

/** 演出の始まりから、街の全部が明るくなるまで。 */
export function getClearFinishOffsetMs(citySize: number): number {
  return getClearStepOffsetMs(citySize - 1) + LOT_DURATION_MS;
}

// 動きは終わった後に残さない。最後の姿は、全部建った盤面の見た目と同じにする。
const appearKeyframes: Keyframe[] = [{ opacity: 0 }, {}];
const flashKeyframes: Keyframe[] = [{}, { opacity: 0.6, offset: 0.3 }, {}];

function animateLots(container: HTMLElement): Animation[] {
  return Array.from(
    container.querySelectorAll('[data-clear-part="lot"]'),
  ).flatMap(
    (element) =>
      element.animate?.(appearKeyframes, {
        duration: LOT_DURATION_MS,
        delay: getClearStepOffsetMs(
          Number(element.getAttribute("data-clear-step")),
        ),
        easing: MOTION_EASING.celebrate,
        fill: "backwards",
      }) ?? [],
  );
}

function animateRoofs(container: HTMLElement, citySize: number): Animation[] {
  return Array.from(
    container.querySelectorAll('[data-clear-part="roof"]'),
  ).flatMap(
    (element) =>
      element.animate?.(flashKeyframes, {
        duration: ROOF_DURATION_MS,
        // 仕上げの和音と同じ瞬間に、街じゅうの屋上を光らせる。
        delay: getClearFinishOffsetMs(citySize),
        easing: MOTION_EASING.celebrate,
      }) ?? [],
  );
}

/** 低いビルのマスから順に明るくし、最後に街じゅうの屋上を一度光らせる。 */
export function SkyscrapersClearAnimation({
  active,
  citySize,
  onComplete,
  children,
}: SkyscrapersClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 明るくなった姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }
    const container = containerRef.current;
    return playAnimations({
      animate() {
        return container
          ? [...animateLots(container), ...animateRoofs(container, citySize)]
          : [];
      },
      completion: {
        type: "after-duration",
        durationMs: getClearFinishOffsetMs(citySize) + CLEAR_HOLD_MS,
      },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, citySize, onComplete]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };

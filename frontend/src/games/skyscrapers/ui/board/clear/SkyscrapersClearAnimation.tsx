import { type ReactNode, useLayoutEffect, useRef } from "react";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type SkyscrapersClearAnimationProps = {
  active: boolean;
  floorCount: number;
  onComplete: () => void;
  children: ReactNode;
};

const FIRST_FLOOR_OFFSET_MS = 260;
const FLOOR_INTERVAL_MS = 180;
const FLOOR_DURATION_MS = 260;
const ROOF_DURATION_MS = 320;
const CLEAR_HOLD_MS = 700;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

export function getClearFloorOffsetMs(floor: number): number {
  return FIRST_FLOOR_OFFSET_MS + floor * FLOOR_INTERVAL_MS;
}

/** 演出の始まりから、街の全部が明るくなるまで。 */
export function getClearFinishOffsetMs(floorCount: number): number {
  return getClearFloorOffsetMs(floorCount - 1) + FLOOR_DURATION_MS;
}

// 動きは終わった後に残さない。最後の姿は、全部建った盤面の見た目と同じにする。
const appearKeyframes: Keyframe[] = [{ opacity: 0 }, {}];

function animateFloors(container: HTMLElement): Animation[] {
  return Array.from(
    container.querySelectorAll('[data-clear-part="floor"]'),
  ).flatMap(
    (element) =>
      element.animate?.(appearKeyframes, {
        duration: FLOOR_DURATION_MS,
        delay: getClearFloorOffsetMs(
          Number(element.getAttribute("data-clear-step")),
        ),
        easing: MOTION_EASING.celebrate,
        fill: "backwards",
      }) ?? [],
  );
}

function animateRoofs(container: HTMLElement, floorCount: number): Animation[] {
  return Array.from(
    container.querySelectorAll('[data-clear-part="roof"]'),
  ).flatMap(
    (element) =>
      element.animate?.(appearKeyframes, {
        duration: ROOF_DURATION_MS,
        // 仕上げの和音と同じ瞬間に、街じゅうの屋上を明るくする。
        delay: getClearFinishOffsetMs(floorCount),
        easing: MOTION_EASING.celebrate,
        fill: "backwards",
      }) ?? [],
  );
}

/** 街じゅうのビルの窓に下の階から順に明かりをともし、最後に屋上を明るくする。 */
export function SkyscrapersClearAnimation({
  active,
  floorCount,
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
          ? [
              ...animateFloors(container),
              ...animateRoofs(container, floorCount),
            ]
          : [];
      },
      completion: {
        type: "after-duration",
        durationMs: getClearFinishOffsetMs(floorCount) + CLEAR_HOLD_MS,
      },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, floorCount, onComplete]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };

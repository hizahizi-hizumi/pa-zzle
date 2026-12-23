import { type ReactNode, useLayoutEffect, useRef } from "react";
import { cityColors } from "@/games/skyscrapers/ui/city-colors";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type SkyscrapersClearAnimationProps = {
  active: boolean;
  floorCount: number;
  onComplete: () => void;
  children: ReactNode;
};

const EVENING_DURATION_MS = 700;
const FIRST_FLOOR_OFFSET_MS = 260;
const FLOOR_INTERVAL_MS = 180;
const FLOOR_DURATION_MS = 260;
const CLEAR_HOLD_MS = 700;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

function getClearFloorOffsetMs(floor: number): number {
  return FIRST_FLOOR_OFFSET_MS + floor * FLOOR_INTERVAL_MS;
}

// 動きは終わった後に残さない。最後の姿は、全部建った盤面（`data-completed`）の見た目と同じにする。
const eveningKeyframesByPart = {
  street: [
    { backgroundColor: cityColors.street },
    { backgroundColor: cityColors["evening-street"] },
  ],
  lot: [
    { backgroundColor: cityColors.lot },
    { backgroundColor: cityColors["evening-lot"] },
  ],
} as const satisfies Record<string, Keyframe[]>;

const floorKeyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

function animateEvening(container: HTMLElement): Animation[] {
  return Object.entries(eveningKeyframesByPart).flatMap(([part, keyframes]) =>
    Array.from(
      container.querySelectorAll(`[data-clear-part="${part}"]`),
    ).flatMap(
      (element) =>
        element.animate?.([...keyframes], {
          duration: EVENING_DURATION_MS,
          easing: MOTION_EASING.standard,
        }) ?? [],
    ),
  );
}

function animateFloors(container: HTMLElement): Animation[] {
  return Array.from(
    container.querySelectorAll('[data-clear-part="floor"]'),
  ).flatMap(
    (element) =>
      element.animate?.(floorKeyframes, {
        duration: FLOOR_DURATION_MS,
        delay: getClearFloorOffsetMs(
          Number(element.getAttribute("data-clear-step")),
        ),
        easing: MOTION_EASING.celebrate,
        fill: "backwards",
      }) ?? [],
  );
}

/** 街を夕方にして、窓の明かりを下の階から順にともす。 */
export function SkyscrapersClearAnimation({
  active,
  floorCount,
  onComplete,
  children,
}: SkyscrapersClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 明かりのともった姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }
    const container = containerRef.current;
    return playAnimations({
      animate() {
        return container
          ? [...animateEvening(container), ...animateFloors(container)]
          : [];
      },
      completion: {
        type: "after-duration",
        durationMs:
          getClearFloorOffsetMs(floorCount - 1) +
          FLOOR_DURATION_MS +
          CLEAR_HOLD_MS,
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

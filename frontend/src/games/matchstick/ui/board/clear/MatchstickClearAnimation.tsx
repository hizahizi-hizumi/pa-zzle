import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  FLAME_SPREAD_MS,
  FLAME_START_DELAY_MS,
} from "@/games/matchstick/ui/board/clear/clear-timing";
import { playAnimations } from "@/lib/motion";

type MatchstickClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const FLAME_MS = 900;
const CLEAR_HOLD_MS = 450;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;

const flameKeyframes: Keyframe[] = [
  { opacity: 1, transform: "scale(0)", easing: "ease-out" },
  { opacity: 1, transform: "scale(1.1, 1)", offset: 0.16 },
  { opacity: 1, transform: "scale(0.94, 0.9)", offset: 0.34 },
  { opacity: 1, transform: "scale(1.04, 1)", offset: 0.52 },
  { opacity: 1, transform: "scale(0.96, 0.92)", offset: 0.72 },
  { opacity: 1, transform: "scale(0)" },
];

/**
 * 式の左の字から順に棒の頭へ火がともり、消えた後に、直した式をそのまま見せる。
 * 動きを減らす設定では、全部の棒の頭に火がともった姿を、結果へ進むまで動かさずに見せる。
 */
export function MatchstickClearAnimation({
  active,
  onComplete,
  children,
}: MatchstickClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const flames = Array.from(
          containerRef.current?.querySelectorAll<SVGElement>(
            "[data-matchstick-flame]",
          ) ?? [],
          (element) => ({
            element,
            cellIndex: Number(element.dataset.matchstickFlame),
          }),
        );
        const lastCellIndex = Math.max(
          1,
          ...flames.map(({ cellIndex }) => cellIndex),
        );
        return flames.flatMap(
          ({ element, cellIndex }) =>
            element.animate?.(flameKeyframes, {
              duration: FLAME_MS,
              delay:
                FLAME_START_DELAY_MS +
                (cellIndex / lastCellIndex) * FLAME_SPREAD_MS,
            }) ?? [],
        );
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div
      ref={containerRef}
      data-matchstick-clearing={active || undefined}
      className="size-full"
    >
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };

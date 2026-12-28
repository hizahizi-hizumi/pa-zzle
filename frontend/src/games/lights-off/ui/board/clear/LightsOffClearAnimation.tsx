import { type ReactNode, useLayoutEffect, useRef } from "react";

import { PLAY_GROUND_SPLIT_ANGLE_DEG } from "@/components/PlayGroundOverlay";
import { LIGHT_SPREAD_MS } from "@/games/lights-off/ui/board/light-spread";
import { playAnimations } from "@/lib/motion";

type LightsOffClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const SWEEP_MS = 700;
const CLEAR_HOLD_MS = 250;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;

const sweepKeyframes: Keyframe[] = [
  { opacity: 1, transform: "translateX(-85%)" },
  { opacity: 1, transform: "translateX(85%)" },
];

/** 全部消えた盤を、背景の境目と同じ傾きの白い光が1本、一度だけ横切る。 */
export function LightsOffClearAnimation({
  active,
  onComplete,
  children,
}: LightsOffClearAnimationProps) {
  const sweepRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate: () =>
        sweepRef.current?.animate
          ? [
              sweepRef.current.animate(sweepKeyframes, {
                duration: SWEEP_MS,
                delay: LIGHT_SPREAD_MS,
              }),
            ]
          : [],
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div className="relative size-full">
      {children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <span
          ref={sweepRef}
          className="absolute inset-0 opacity-0"
          style={{
            backgroundImage: `linear-gradient(${PLAY_GROUND_SPLIT_ANGLE_DEG}deg, transparent 42%, var(--play-touch) 50%, transparent 58%)`,
          }}
        />
      </span>
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };

import { type ReactNode, useEffect, useRef } from "react";

import {
  CLEAR_HOLD_MS,
  CLEAR_WAVE_DURATION_MS,
  CLEAR_WAVE_STAGGER_MS,
} from "@/games/takuzu/ui/board/clear/clear-wave-timing";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type TakuzuClearAnimationProps = {
  active: boolean;
  /** 解き終えた姿で見せるか。演出が終わった後も続ける。 */
  cleared: boolean;
  size: number;
  onComplete: () => void;
  children: ReactNode;
};

/** 光の帯を、盤の左の外から右の外まで動かす。割合は帯の幅に対する比。 */
const lightBandKeyframes: Keyframe[] = [
  { transform: "translateX(-140%) skewX(var(--takuzu-light-slant))" },
  { transform: "translateX(240%) skewX(var(--takuzu-light-slant))" },
];

/** 斜めの切り口と同じ、横1に対して縦3の傾き。 */
const LIGHT_SLANT_DEG = (Math.atan(1 / 3) * 180) / Math.PI;

export function TakuzuClearAnimation({
  active,
  cleared,
  size,
  onComplete,
  children,
}: TakuzuClearAnimationProps) {
  const lightBandRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const animation = lightBandRef.current?.animate?.(lightBandKeyframes, {
          duration: CLEAR_WAVE_DURATION_MS + (size - 1) * CLEAR_WAVE_STAGGER_MS,
          easing: MOTION_EASING.standard,
        });
        return animation ? [animation] : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, size, onComplete]);

  return (
    <div
      data-cleared={cleared || undefined}
      className="group/clear relative isolate size-full"
    >
      {/* 帯が通る間も数字を読めるよう、光は数字の下に通す。 */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <span
          ref={lightBandRef}
          data-clear-light=""
          className="absolute inset-y-0 left-0 w-1/2 bg-linear-to-r from-transparent via-play-touch to-transparent"
          style={{
            ["--takuzu-light-slant" as string]: `${LIGHT_SLANT_DEG}deg`,
            transform: "translateX(-140%)",
          }}
        />
      </span>
      <div className="relative flex size-full">{children}</div>
    </div>
  );
}

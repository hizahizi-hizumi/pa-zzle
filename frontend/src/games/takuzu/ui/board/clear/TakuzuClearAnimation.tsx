import { type ReactNode, useEffect, useRef } from "react";

import {
  CLEAR_HOLD_MS,
  CLEAR_WAVE_DURATION_MS,
  CLEAR_WAVE_PEAK_MS,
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

const digitSelector = "[data-takuzu-digit]";

/** いちばんふくらむ時を音の鳴る時に合わせるため、緩急は動き全体ではなく区間ごとに付ける。 */
const digitSwellKeyframes: Keyframe[] = [
  { transform: "scale(1)", easing: MOTION_EASING.standard },
  {
    transform: "scale(1.25)",
    offset: CLEAR_WAVE_PEAK_MS / CLEAR_WAVE_DURATION_MS,
    easing: MOTION_EASING.standard,
  },
  { transform: "scale(1)" },
];

export function TakuzuClearAnimation({
  active,
  cleared,
  size,
  onComplete,
  children,
}: TakuzuClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const digits =
          containerRef.current?.querySelectorAll<SVGElement>(digitSelector) ??
          [];
        return Array.from(digits).flatMap(
          (digit, cellIndex) =>
            digit.animate?.(digitSwellKeyframes, {
              duration: CLEAR_WAVE_DURATION_MS,
              delay: (cellIndex % size) * CLEAR_WAVE_STAGGER_MS,
            }) ?? [],
        );
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, size, onComplete]);

  return (
    <div
      ref={containerRef}
      data-cleared={cleared || undefined}
      className="group/clear flex size-full"
    >
      {children}
    </div>
  );
}

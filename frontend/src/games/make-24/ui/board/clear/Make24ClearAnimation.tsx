import { type ReactNode, useLayoutEffect, useRef } from "react";

import { workshopColors } from "@/games/make-24/ui/workshop-colors";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type Make24ClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_DURATION_MS = 900;
const CLEAR_HOLD_MS = 500;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

// 動きは終わった後に残さない。最後の姿は、完成した札の見た目と同じにする。
const finishedCardKeyframes: Keyframe[] = [
  {
    transform: "scale(1)",
    backgroundColor: workshopColors.iron,
    color: workshopColors["iron-ink"],
  },
  {
    transform: "scale(0.94)",
    backgroundColor: workshopColors.heat,
    color: workshopColors["iron-ink"],
    offset: 0.35,
  },
  {
    transform: "scale(1.06)",
    backgroundColor: workshopColors.gold,
    color: workshopColors["gold-ink"],
    offset: 0.7,
  },
  {
    transform: "scale(1)",
    backgroundColor: workshopColors.gold,
    color: workshopColors["gold-ink"],
  },
];

/** 24になった地金を溶かし、金に仕上げてから結果へ進める。 */
export function Make24ClearAnimation({
  active,
  onComplete,
  children,
}: Make24ClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // 仕上がった姿を一瞬見せてから始まりの姿へ戻らないよう、描く前に動きを当てる。
  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    const finishedCard = containerRef.current?.querySelector(
      '[data-make-24-card="finished"]',
    );
    return playAnimations({
      animate() {
        const animation = finishedCard?.animate?.(finishedCardKeyframes, {
          duration: CLEAR_DURATION_MS,
          easing: MOTION_EASING.standard,
        });
        return animation ? [animation] : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div ref={containerRef} className="w-full">
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };

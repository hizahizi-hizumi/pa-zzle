import { type ReactNode, useEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type LightUpClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 順にともる電球。盤面の電球が `data-clear-bulb-step` にともる順番を置く。 */
const bulbSelector = "[data-clear-bulb-step]";

export const CLEAR_BULB_STAGGER_MS = 60;
const CLEAR_BULB_DURATION_MS = 420;
const CLEAR_BULB_PEAK_OFFSET = 0.35;
const CLEAR_HOLD_MS = 320;

const clearBulbKeyframes: Keyframe[] = [
  { filter: "brightness(1) drop-shadow(0 0 0 rgb(255 214 102 / 0))" },
  {
    filter: "brightness(1.35) drop-shadow(0 0 8px rgb(255 214 102 / 0.95))",
    offset: CLEAR_BULB_PEAK_OFFSET,
  },
  { filter: "brightness(1) drop-shadow(0 0 0 rgb(255 214 102 / 0))" },
];

function getBulbStep(element: HTMLElement): number {
  return Number(element.dataset.clearBulbStep ?? 0);
}

/** 展示室の電球を、上の行から1つずつ明るくともしてから結果へ進める。 */
export function LightUpClearAnimation({
  active,
  onComplete,
  children,
}: LightUpClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const bulbElements =
          containerRef.current?.querySelectorAll<HTMLElement>(bulbSelector) ??
          [];
        return Array.from(bulbElements).flatMap(function animateBulb(element) {
          return (
            element.animate?.(clearBulbKeyframes, {
              duration: CLEAR_BULB_DURATION_MS,
              delay: getBulbStep(element) * CLEAR_BULB_STAGGER_MS,
              easing: MOTION_EASING.celebrate,
            }) ?? []
          );
        });
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}

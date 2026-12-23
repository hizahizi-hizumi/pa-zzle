import { type ReactNode, useLayoutEffect, useRef } from "react";

import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NumberSnakeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 広い盤面でも道をたどり終えるまでを長引かせない。 */
const CLEAR_TRAVEL_MS = 1_200;
const CLEAR_BEAD_DURATION_MS = 420;
const CLEAR_HOLD_MS = 320;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

// 動きは終わった後に残さない。
const beadKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(1.26)", offset: 0.35 },
  { transform: "scale(1)" },
];

function animateBeads(container: HTMLElement): Animation[] {
  const beads = Array.from(
    container.querySelectorAll<HTMLElement>("[data-bead]"),
  );
  return beads.flatMap(function animateBead(bead) {
    const order = Number(bead.dataset.bead) - 1;
    return (
      bead.animate?.(beadKeyframes, {
        duration: CLEAR_BEAD_DURATION_MS,
        delay: (order / beads.length) * CLEAR_TRAVEL_MS,
        easing: MOTION_EASING.celebrate,
      }) ?? []
    );
  });
}

/** 1から最後の数字まで、1本の道に沿って玉を順に弾ませてから結果へ進める。 */
export function NumberSnakeClearAnimation({
  active,
  onComplete,
  children,
}: NumberSnakeClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        return containerRef.current ? animateBeads(containerRef.current) : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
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

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };

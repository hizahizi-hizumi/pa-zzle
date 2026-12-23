import { type ReactNode, useLayoutEffect, useRef } from "react";

import { numberSnakeTone } from "@/games/number-snake/ui/number-snake-tone";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NumberSnakeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 1の玉から最後の玉まで進む時間。広い盤面でも道をたどり終えるまでを長引かせない。 */
export const CLEAR_TRAVEL_MS = 1_100;
const CLEAR_BEAD_MS = 360;
const CLEAR_BEAD_PEAK_OFFSET = 0.35;
/** 道が着いてから、玉がいちばん持ち上がるまで。 */
export const CLEAR_BEAD_PEAK_MS = CLEAR_BEAD_MS * CLEAR_BEAD_PEAK_OFFSET;
/** 道をたどり終え、1本になった全体が持ち上がるまで。 */
export const CLEAR_FINISH_OFFSET_MS = CLEAR_TRAVEL_MS + 180;
const CLEAR_FINISH_MS = 420;
const CLEAR_HOLD_MS = 320;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

const beadKeyframes: Keyframe[] = [
  { transform: "none" },
  { transform: "translateY(-6%) scale(1.2)", offset: CLEAR_BEAD_PEAK_OFFSET },
  { transform: "none" },
];

const finishKeyframes: Keyframe[] = [
  { transform: "none" },
  { transform: "scale(1.1)", offset: 0.4 },
  { transform: "none" },
];

/** 道の割合 `progress`（0〜1）に着く時刻。 */
export function getClearArrivalMs(progress: number): number {
  return progress * CLEAR_TRAVEL_MS;
}

function animateStrand(container: HTMLElement): Animation[] {
  const beads = Array.from(
    container.querySelectorAll<HTMLElement>("[data-bead]"),
  );
  const cords = Array.from(
    container.querySelectorAll<SVGLineElement>("[data-link] line:last-child"),
  );
  const lastOrder = Math.max(1, beads.length - 1);

  const beadAnimations = beads.flatMap((bead) => {
    const order = Number(bead.dataset.bead) - 1;
    return [
      bead.animate?.(beadKeyframes, {
        duration: CLEAR_BEAD_MS,
        delay: getClearArrivalMs(order / lastOrder),
        easing: MOTION_EASING.celebrate,
      }),
      bead.animate?.(finishKeyframes, {
        duration: CLEAR_FINISH_MS,
        delay: CLEAR_FINISH_OFFSET_MS,
        easing: MOTION_EASING.celebrate,
        composite: "add",
      }),
    ].filter((animation) => animation !== undefined);
  });
  const cordAnimations = cords.flatMap((cord, index) => {
    return (
      cord.animate?.(
        [
          { stroke: numberSnakeTone.cord },
          { stroke: numberSnakeTone["cord-bright"] },
        ],
        {
          duration: CLEAR_BEAD_MS / 2,
          delay: getClearArrivalMs((index + 0.5) / lastOrder),
          easing: MOTION_EASING.enter,
          fill: "forwards",
        },
      ) ?? []
    );
  });
  return [...beadAnimations, ...cordAnimations];
}

/** 1から最後の数字まで、道に沿って玉を弾ませながら線を張り、1本になった全体を持ち上げてから結果へ進める。 */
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
        return containerRef.current ? animateStrand(containerRef.current) : [];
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

import { type ReactNode, useContext, useLayoutEffect, useRef } from "react";
import {
  getNumberSnakeClearArrivalMs,
  NUMBER_SNAKE_CLEAR_BEAD_MS,
  NUMBER_SNAKE_CLEAR_BEAD_PEAK_OFFSET,
  NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS,
} from "@/games/number-snake/ui/board/board-motion-timing";

import { numberSnakeTone } from "@/games/number-snake/ui/number-snake-tone";
import { TrialWorldContext } from "@/games/number-snake/ui/world-trial/trial-world";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type NumberSnakeClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_FINISH_MS = 420;
const CLEAR_HOLD_MS = 320;
const CLEAR_REDUCED_MOTION_HOLD_MS = 900;

const beadKeyframes: Keyframe[] = [
  { transform: "none" },
  {
    transform: "translateY(-6%) scale(1.2)",
    offset: NUMBER_SNAKE_CLEAR_BEAD_PEAK_OFFSET,
  },
  { transform: "none" },
];

const finishKeyframes: Keyframe[] = [
  { transform: "none" },
  { transform: "scale(1.1)", offset: 0.4 },
  { transform: "none" },
];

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
        duration: NUMBER_SNAKE_CLEAR_BEAD_MS,
        delay: getNumberSnakeClearArrivalMs(order / lastOrder),
        easing: MOTION_EASING.celebrate,
      }),
      bead.animate?.(finishKeyframes, {
        duration: CLEAR_FINISH_MS,
        delay: NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS,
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
          duration: NUMBER_SNAKE_CLEAR_BEAD_MS / 2,
          delay: getNumberSnakeClearArrivalMs((index + 0.5) / lastOrder),
          easing: MOTION_EASING.enter,
          // 着くまでは完成する前の色で待たせる。最後の姿は、完成した盤面の線の色と同じにする。
          fill: "backwards",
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
  const clearMs = useContext(TrialWorldContext).world?.clearMs ?? 0;

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        // 試作の世界は、盤面の絵が自分で動く。
        return containerRef.current && clearMs === 0
          ? animateStrand(containerRef.current)
          : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: clearMs,
      onFinished: onComplete,
    });
  }, [active, onComplete, clearMs]);

  return (
    <div ref={containerRef} className="size-full">
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };

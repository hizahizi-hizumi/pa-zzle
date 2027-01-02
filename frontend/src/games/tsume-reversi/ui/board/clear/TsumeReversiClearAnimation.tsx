import { type ReactNode, useLayoutEffect, useRef } from "react";

import type { TsumeReversiMove } from "@/games/tsume-reversi/puzzle/rules";
import {
  CLEAR_TURN_MS,
  CLEAR_WAVE_STEP_MS,
  getTsumeReversiClearStartMs,
} from "@/games/tsume-reversi/ui/board/clear/clear-timing";
import {
  getStoneTilt,
  getTsumeReversiStoneDirection,
  showStoneBack,
  stoneSelector,
} from "@/games/tsume-reversi/ui/board/stone-flip";
import { playAnimations } from "@/lib/motion";

type TsumeReversiClearAnimationProps = {
  active: boolean;
  /** 全部黒にした手。最後の操作が石を置いた手でなければ null。 */
  lastMove: TsumeReversiMove | null;
  onComplete: () => void;
  children: ReactNode;
};

const CLEAR_HOLD_MS = 350;
const CLEAR_REDUCED_MOTION_HOLD_MS = 1000;

function animateStoneTurn(
  stone: Element,
  angleDeg: number,
  delayMs: number,
): Animation[] {
  const turn = stone.animate?.(
    [1, 0, 1, 0, 1].map((width) => ({
      transform: getStoneTilt(angleDeg, width),
      easing: "ease-in-out",
    })),
    { delay: delayMs, duration: CLEAR_TURN_MS },
  );
  const back = showStoneBack(
    stone,
    delayMs + CLEAR_TURN_MS / 4,
    delayMs + (CLEAR_TURN_MS * 3) / 4,
  );
  return [turn, back].filter((animation) => animation !== undefined);
}

/** 最後に置いた石から、石が順に1回転して黒へ戻り、盤の端まで伝わる。 */
export function TsumeReversiClearAnimation({
  active,
  lastMove,
  onComplete,
  children,
}: TsumeReversiClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        if (lastMove === null) {
          return [];
        }
        const startMs = getTsumeReversiClearStartMs(lastMove);
        const cells = containerRef.current?.querySelectorAll("button") ?? [];
        return Array.from(cells).flatMap((cell, cellIndex) => {
          const stone = cell.querySelector(stoneSelector);
          if (!stone) {
            return [];
          }
          const { stepCount, angleDeg } = getTsumeReversiStoneDirection(
            lastMove.cellIndex,
            cellIndex,
          );
          return animateStoneTurn(
            stone,
            angleDeg,
            startMs + stepCount * CLEAR_WAVE_STEP_MS,
          );
        });
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: CLEAR_REDUCED_MOTION_HOLD_MS,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, lastMove, onComplete]);

  return (
    <div ref={containerRef} className="relative size-full">
      {children}
    </div>
  );
}

export const _private = { CLEAR_REDUCED_MOTION_HOLD_MS };

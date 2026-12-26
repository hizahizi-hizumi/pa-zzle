import { type ReactNode, useEffect, useRef } from "react";

import { MINESWEEPER_CLEAR_SHINE_COLOR } from "@/games/minesweeper/ui/board/minesweeper-tone";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type MinesweeperClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** クリア音（`assets/sounds/cleared.flac`）に合わせた盤面完成の長さ。 */
const CELL_HIGHLIGHT_MS = 240;
const CELL_STAGGER_MS = 440;
const CLEAR_HOLD_MS = 200;
const CLEAR_UNANIMATED_HOLD_MS =
  CELL_HIGHLIGHT_MS + CELL_STAGGER_MS + CLEAR_HOLD_MS;

function animateCompletedCells(container: HTMLElement): Animation[] {
  const cells = Array.from(
    container.querySelectorAll<HTMLElement>('[data-cell-state="revealed"]'),
  );
  const lastIndex = Math.max(1, cells.length - 1);
  return cells.flatMap((cell, index) => {
    if (typeof cell.animate !== "function") {
      return [];
    }
    return [
      cell.animate(
        // マスの面は縁の線より上にあるので、線を塗りつぶさないよう乗算で重ねる。
        [
          { mixBlendMode: "multiply" },
          {
            backgroundColor: MINESWEEPER_CLEAR_SHINE_COLOR,
            mixBlendMode: "multiply",
            offset: 0.45,
          },
          { mixBlendMode: "multiply" },
        ],
        {
          duration: CELL_HIGHLIGHT_MS,
          delay: Math.round((index / lastIndex) * CELL_STAGGER_MS),
          easing: MOTION_EASING.celebrate,
        },
      ),
    ];
  });
}

export function MinesweeperClearAnimation({
  active,
  onComplete,
  children,
}: MinesweeperClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const container = containerRef.current;
        return container ? animateCompletedCells(container) : [];
      },
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: CLEAR_UNANIMATED_HOLD_MS,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div ref={containerRef} className="relative">
      {children}
    </div>
  );
}

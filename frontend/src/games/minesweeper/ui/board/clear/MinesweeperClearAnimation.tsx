import { type ReactNode, useEffect, useRef } from "react";

import { minesweeperGroundDesign } from "@/games/minesweeper/ui/minesweeper-ground-design";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type MinesweeperClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** クリア音（`assets/sounds/cleared.flac`）に合わせた盤面完成の長さ。 */
const CELL_HIGHLIGHT_MS = 300;
const SWEEP_MS = 380;
const CLEAR_HOLD_MS = 200;
const CLEAR_UNANIMATED_HOLD_MS = CELL_HIGHLIGHT_MS + SWEEP_MS + CLEAR_HOLD_MS;

const openedCellKeyframes: Keyframe[] = [
  // マスの面は縁の線より上にあるので、線を塗りつぶさないよう乗算で重ねる。
  { mixBlendMode: "multiply" },
  {
    backgroundColor: minesweeperGroundDesign.groundColor,
    mixBlendMode: "multiply",
    offset: 0.45,
  },
  { mixBlendMode: "multiply" },
];

const mineKeyframes: Keyframe[] = [
  { transform: "scale(0)" },
  { transform: "scale(1.2)", offset: 0.6 },
  { transform: "scale(1)" },
];

/** 横1に対して縦3の傾きで下りる斜めの境目と同じ向きの帯が、左下から右上へ渡るときの、マスの順番。 */
function getSweepPosition({ offsetLeft, offsetTop }: HTMLElement): number {
  return offsetLeft - offsetTop / 3;
}

function animateClearedCells(container: HTMLElement): Animation[] {
  const cells = Array.from(
    container.querySelectorAll<HTMLElement>(
      '[data-cell-state="revealed"], [data-cell-state="mine"]',
    ),
  );
  const positions = cells.map(getSweepPosition);
  const start = Math.min(...positions);
  const length = Math.max(1, Math.max(...positions) - start);
  return cells.flatMap((cell, index) => {
    const isMine = cell.dataset.cellState === "mine";
    const target = isMine ? cell.querySelector("svg") : cell;
    if (typeof target?.animate !== "function") {
      return [];
    }
    return [
      target.animate(isMine ? mineKeyframes : openedCellKeyframes, {
        duration: CELL_HIGHLIGHT_MS,
        delay: Math.round(
          (((positions[index] ?? start) - start) / length) * SWEEP_MS,
        ),
        easing: MOTION_EASING.celebrate,
        fill: "backwards",
      }),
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
        return container ? animateClearedCells(container) : [];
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

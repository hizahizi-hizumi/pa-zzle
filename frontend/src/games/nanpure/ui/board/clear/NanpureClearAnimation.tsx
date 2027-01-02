import { type ReactNode, useLayoutEffect, useRef } from "react";
import {
  changesBoard,
  drawClosingLine,
  getMotionOption,
  getSlantDelayMs,
  STILL_HOLD_MS,
} from "@/games/motion-option";
import {
  getNanpureColumnIndex,
  getNanpureRowIndex,
} from "@/games/nanpure/puzzle/board";
import {
  CLEAR_HOLD_MS,
  CLEAR_PART_MS,
  getClearSpreadDelayMs,
  REDUCED_MOTION_CLEAR_HOLD_MS,
} from "@/games/play-motion";
import { playAnimations } from "@/lib/motion";
import { cn } from "@/lib/utils";

type NanpureClearAnimationProps = {
  active: boolean;
  /** 最後の数字を入れたマス。無ければ、盤の真ん中から広げる。 */
  lastCellIndex?: number | null;
  /** 完成した姿で見せるか。 */
  solved?: boolean;
  onComplete: () => void;
  children: ReactNode;
};

const CENTER_CELL_INDEX = 40;

/** 最初からある数字も、最後に入れた数字から順に自分の数字の色と太さへ染める。 */
function animateDigits(
  container: HTMLElement,
  lastCellIndex: number,
): Animation[] {
  const cells = Array.from(
    container.querySelectorAll<HTMLElement>("[data-nanpure-digit]"),
  );
  const distances = cells.map((_, cellIndex) =>
    Math.hypot(
      getNanpureRowIndex(cellIndex) - getNanpureRowIndex(lastCellIndex),
      getNanpureColumnIndex(cellIndex) - getNanpureColumnIndex(lastCellIndex),
    ),
  );
  const farthest = Math.max(...distances);
  return cells.flatMap((cell, cellIndex) => {
    // 数字そのものは完成した姿で描いてあるので、変わる前の姿はマスから読む。
    const { color, fontWeight } = getComputedStyle(cell.parentElement ?? cell);
    return cell.dataset.nanpureDigit === "clue"
      ? (cell.animate?.([{ color, fontWeight }, {}], {
          delay:
            getMotionOption() === 2
              ? getSlantDelayMs(cell, container)
              : getClearSpreadDelayMs(distances[cellIndex]!, farthest),
          duration: CLEAR_PART_MS,
          easing: "ease-in-out",
          fill: "both",
        }) ?? [])
      : [];
  });
}

function animateOption(
  container: HTMLElement,
  lastCellIndex: number,
): Animation[] {
  switch (getMotionOption()) {
    case 1:
    case 2:
      return animateDigits(container, lastCellIndex);
    case 3:
      return drawClosingLine(container, {
        x: (getNanpureColumnIndex(lastCellIndex) + 0.5) / 9,
        y: (getNanpureRowIndex(lastCellIndex) + 0.5) / 9,
      });
    case 4:
      return [];
    case 5:
      return [
        container.animate(
          [
            { filter: "saturate(1) brightness(1)" },
            { filter: "saturate(1.3) brightness(1.06)", offset: 0.5 },
            { filter: "saturate(1) brightness(1)" },
          ],
          { delay: 320, duration: 700, easing: "ease-in-out" },
        ),
      ];
  }
}

export function NanpureClearAnimation({
  active,
  lastCellIndex,
  solved = active,
  onComplete,
  children,
}: NanpureClearAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 始めた演出を、選んだマスの変化で始め直さない
  useLayoutEffect(() => {
    if (!active) {
      return;
    }
    return playAnimations({
      animate: () =>
        containerRef.current
          ? animateOption(
              containerRef.current,
              lastCellIndex ?? CENTER_CELL_INDEX,
            )
          : [],
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: REDUCED_MOTION_CLEAR_HOLD_MS,
      unanimatedHoldMs: STILL_HOLD_MS,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative",
        solved &&
          changesBoard() &&
          "**:data-[nanpure-digit=clue]:font-medium **:data-[nanpure-digit=clue]:text-play-own",
      )}
    >
      {children}
    </div>
  );
}

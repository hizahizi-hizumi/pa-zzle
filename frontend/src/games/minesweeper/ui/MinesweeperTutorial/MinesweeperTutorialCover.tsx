import { type ReactNode, useEffect, useRef } from "react";

import { MinesweeperBoardGrid } from "@/games/minesweeper/ui/board/MinesweeperBoardGrid";
import { minesweeperToneClassNames } from "@/games/minesweeper/ui/board/minesweeper-tone";
import { CLEAR_CHANGE_MS } from "@/games/play-motion";
import { MOTION_EASING, playAnimations } from "@/lib/motion";
import { cn } from "@/lib/utils";

type MinesweeperTutorialCoverProps = {
  active: boolean;
  rows: number;
  columns: number;
  startCoveredCellIndices: readonly number[];
  onComplete: () => void;
  children: ReactNode;
};

const COVER_SETTLE_MS = 80;

const coverKeyframes: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

function getCellKey(row: number, column: number): string {
  return `${row}:${column}`;
}

export function MinesweeperTutorialCover({
  active,
  rows,
  columns,
  startCoveredCellIndices,
  onComplete,
  children,
}: MinesweeperTutorialCoverProps) {
  const coverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const faces =
          coverRef.current?.querySelectorAll<HTMLElement>(
            "[data-cover-face]",
          ) ?? [];
        return Array.from(faces).flatMap(function animateFace(element) {
          return (
            element.animate?.(coverKeyframes, {
              duration: CLEAR_CHANGE_MS,
              easing: MOTION_EASING.settle,
              fill: "both",
            }) ?? []
          );
        });
      },
      completion: { type: "after-animations", holdMs: COVER_SETTLE_MS },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  return (
    <div className="relative">
      {children}
      {active && (
        <MinesweeperBoardGrid
          ref={coverRef}
          columns={columns}
          presentation="cover"
          aria-hidden="true"
        >
          {Array.from(
            { length: rows * columns },
            function renderFace(_, cellIndex) {
              const row = Math.floor(cellIndex / columns);
              const column = cellIndex % columns;
              return startCoveredCellIndices.includes(cellIndex) ? (
                <div
                  key={getCellKey(row, column)}
                  data-cover-face
                  className={cn(
                    "aspect-square outline-(length:--border-width-play-rule) outline-solid outline-offset-[calc(var(--border-width-play-rule)/-2)]",
                    minesweeperToneClassNames.covered,
                    minesweeperToneClassNames.coveredRule,
                  )}
                />
              ) : (
                <div key={getCellKey(row, column)} className="aspect-square" />
              );
            },
          )}
        </MinesweeperBoardGrid>
      )}
    </div>
  );
}

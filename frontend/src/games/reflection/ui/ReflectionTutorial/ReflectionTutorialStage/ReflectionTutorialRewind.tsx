import { type ReactNode, useEffect, useRef } from "react";

import type { ReflectionBoard } from "@/games/reflection/puzzle/board";
import {
  getReflectionBoardGridArea,
  getReflectionFigureTracks,
} from "@/games/reflection/ui/board/board-geometry";
import { ReflectionPieceIcon } from "@/games/reflection/ui/board/ReflectionPieceIcon";
import { MOTION_EASING, playAnimations } from "@/lib/motion";

type ReflectionTutorialRewindProps = {
  active: boolean;
  goal: ReflectionBoard;
  onComplete: () => void;
  children: ReactNode;
};

const REWIND_STAGGER_MS = 90;
const REWIND_DURATION_MS = 240;
const REWIND_SETTLE_MS = 120;

const rewindKeyframes: Keyframe[] = [
  { opacity: 1, transform: "scale(1)" },
  { opacity: 0, transform: "scale(0.6)" },
];

export function ReflectionTutorialRewind({
  active,
  goal,
  onComplete,
  children,
}: ReflectionTutorialRewindProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const tracks = getReflectionFigureTracks(goal.size);

  useEffect(() => {
    if (!active) {
      return;
    }

    return playAnimations({
      animate() {
        const pieces =
          layerRef.current?.querySelectorAll<HTMLElement>(
            "[data-rewind-step]",
          ) ?? [];
        return Array.from(pieces).flatMap(function animatePiece(element) {
          return (
            element.animate?.(rewindKeyframes, {
              duration: REWIND_DURATION_MS,
              delay:
                Number(element.dataset.rewindStep ?? 0) * REWIND_STAGGER_MS,
              easing: MOTION_EASING.exit,
              // 親が場面を切り替えるまで消えた姿を保つ。
              fill: "both",
            }) ?? []
          );
        });
      },
      completion: { type: "after-animations", holdMs: REWIND_SETTLE_MS },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, onComplete]);

  const placed = goal.cells.flatMap((cell, cellIndex) =>
    cell === null ? [] : [{ cell, cellIndex }],
  );

  return (
    <div className="relative size-full">
      {children}
      {active && (
        <div
          ref={layerRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 grid"
          style={{ gridTemplateColumns: tracks, gridTemplateRows: tracks }}
        >
          <div
            className="grid"
            style={{
              ...getReflectionBoardGridArea(goal.size),
              gridTemplateColumns: `repeat(${goal.size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${goal.size}, minmax(0, 1fr))`,
            }}
          >
            {placed.map(({ cell, cellIndex }, step) => (
              <div
                key={cellIndex}
                data-rewind-step={step}
                className="flex items-center justify-center"
                style={{
                  gridRow: Math.floor(cellIndex / goal.size) + 1,
                  gridColumn: (cellIndex % goal.size) + 1,
                }}
              >
                <ReflectionPieceIcon
                  piece={cell}
                  place={{ type: "cell", boardSize: goal.size }}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import type { CSSProperties } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import type { HitofudePuzzleBlockedMove } from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import type { HitofudePuzzleBoard as HitofudePuzzleBoardState } from "@/games/hitofude-puzzle/puzzle/board";
import type { HitofudePuzzleTraceStep } from "@/games/hitofude-puzzle/puzzle/transitions";
import { HitofudePuzzleBoard } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleBoard";
import { hitofudePuzzleGroundClassName } from "@/games/hitofude-puzzle/ui/HitofudePuzzleGround";
import type { HitofudePuzzleExampleCandidate } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/example-board";
import {
  getHitofudePuzzleFigureCellBoxStyle,
  getHitofudePuzzleFigureSide,
  hitofudePuzzleFigureCellClassNames,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-size";
import { cn } from "@/lib/utils";

type HowToPlayBoardProps = {
  board: HitofudePuzzleBoardState;
  path: readonly number[];
  isDeadEnd: boolean;
  solved: boolean;
  clearing: boolean;
  blockedMove: HitofudePuzzleBlockedMove | null;
  hintedCell: number | null;
  candidates?: readonly HitofudePuzzleExampleCandidate[];
  remainingCells?: readonly number[];
  blockedMarkCell?: number | null;
  visibleColumns?: number;
  onBeginStroke: (cell: number) => void;
  onTraceStroke: (step: HitofudePuzzleTraceStep) => void;
  onEndStroke: () => void;
  onClearAnimationComplete: () => void;
};

const markSide =
  "min(calc(var(--hitofude-figure-cell) * 0.38), calc(var(--hitofude-figure-cell) * 1.76 - 53px))";

const centerMarkStyle: CSSProperties = {
  top: "50%",
  left: "50%",
  width: markSide,
  height: markSide,
  transform: "translate(-50%, -50%)",
};

const cornerMarkStyle: CSSProperties = {
  top: "calc(var(--hitofude-figure-cell) * 0.06)",
  left: "calc(var(--hitofude-figure-cell) * 0.06)",
  width: "calc(var(--hitofude-figure-cell) * 0.26)",
  height: "calc(var(--hitofude-figure-cell) * 0.26)",
};

const remainingMarkStyle: CSSProperties = {
  width: "calc(var(--hitofude-figure-cell) * 0.2)",
  height: "calc(var(--hitofude-figure-cell) * 0.2)",
};

export function HowToPlayBoard({
  board,
  path,
  isDeadEnd,
  solved,
  clearing,
  blockedMove,
  hintedCell,
  candidates = [],
  remainingCells = [],
  blockedMarkCell = null,
  visibleColumns = board.size,
  onBeginStroke,
  onTraceStroke,
  onEndStroke,
  onClearAnimationComplete,
}: HowToPlayBoardProps) {
  const side = getHitofudePuzzleFigureSide(board.size);
  const cropped = visibleColumns < board.size;
  return (
    <div
      className={cn(
        "relative shrink-0",
        hitofudePuzzleFigureCellClassNames.example,
      )}
      style={{
        width: getHitofudePuzzleFigureSide(visibleColumns),
        height: side,
        clipPath: cropped ? "inset(-4px)" : undefined,
      }}
    >
      <div
        aria-hidden="true"
        className={cn("absolute inset-0", hitofudePuzzleGroundClassName)}
      />
      <div
        className="absolute top-0 left-0"
        style={{ width: side, height: side }}
      >
        <HitofudePuzzleBoard
          board={board}
          path={path}
          isDeadEnd={isDeadEnd}
          blockedMove={blockedMove}
          solved={solved}
          clearing={clearing}
          interactionDisabled={solved}
          visibleColumns={visibleColumns}
          touchScrollLock="stroke-start"
          onBeginStroke={onBeginStroke}
          onTraceStroke={onTraceStroke}
          onEndStroke={onEndStroke}
          onClearAnimationComplete={onClearAnimationComplete}
        />
        {candidates
          .filter(({ cell }) => cell !== blockedMarkCell)
          .map(({ cell, rejection }) => (
            <span
              key={cell}
              aria-hidden="true"
              data-candidate-cell={cell}
              data-candidate-verdict={
                rejection === null ? "allowed" : "disallowed"
              }
              className="pointer-events-none absolute"
              style={getHitofudePuzzleFigureCellBoxStyle(board.size, cell)}
            >
              <span
                data-candidate-mark=""
                className="absolute flex"
                style={path.includes(cell) ? cornerMarkStyle : centerMarkStyle}
              >
                <HowToPlayVerdictMark
                  verdict={rejection === null ? "allowed" : "disallowed"}
                  placement="board-halo"
                />
              </span>
            </span>
          ))}
        {remainingCells.map((cell) => (
          <span
            key={cell}
            aria-hidden="true"
            data-remaining-cell={cell}
            className="pointer-events-none absolute flex items-center justify-center"
            style={getHitofudePuzzleFigureCellBoxStyle(board.size, cell)}
          >
            <span
              className="rounded-full bg-muted-foreground"
              style={remainingMarkStyle}
            />
          </span>
        ))}
        {hintedCell === null ? null : (
          <span
            aria-hidden="true"
            data-hinted-cell={hintedCell}
            className="pointer-events-none absolute"
            style={getHitofudePuzzleFigureCellBoxStyle(board.size, hintedCell)}
          >
            <HowToPlayPressHint
              frame="inside"
              outline="rounded"
              pointer="inside-corner"
            />
          </span>
        )}
      </div>
    </div>
  );
}

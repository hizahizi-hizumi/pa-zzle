import { type ReactNode, useCallback } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { OverlappingTapHandlers } from "@/components/touch-tap";
import type { PipePuzzleCellPosition } from "@/games/pipe-puzzle/puzzle/board";
import {
  getPipePuzzleCellAccessibleName,
  type PipePuzzleCellView,
} from "@/games/pipe-puzzle/ui/board/cell-accessible-name";
import { PipeFigure } from "@/games/pipe-puzzle/ui/board/PipePuzzleBoard/PipeFigure";
import { cn } from "@/lib/utils";

type PipePuzzleCellProps = {
  cellIndex: number;
  position: PipePuzzleCellPosition;
  view: PipePuzzleCellView;
  disabled: boolean;
  focusable: boolean;
  /** 押しをマスへ通す物にする。 */
  overlay?: ReactNode;
  tapHandlers: OverlappingTapHandlers;
  onElementChange: (
    cellIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
  onFocus: (cellIndex: number) => void;
};

const SOURCE_RADIUS = 0.27;

/** 水のしずく。マスの一辺を1とする。 */
const dropPath =
  "M.5 .33C.56 .42 .61 .48 .61 .55A.11 .11 0 0 1 .39 .55C.39 .48 .44 .42 .5 .33Z";

export function PipePuzzleCell({
  cellIndex,
  position,
  view,
  disabled,
  focusable,
  overlay,
  tapHandlers,
  onElementChange,
  onFocus,
}: PipePuzzleCellProps) {
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(cellIndex, element),
    [cellIndex, onElementChange],
  );
  const { kind, turn, locked, watered, source } = view;

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={getPipePuzzleCellAccessibleName(position, view)}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      {...tapHandlers}
      onFocus={() => onFocus(cellIndex)}
      className={cn(
        "relative min-h-0 min-w-0 touch-manipulation select-none outline-none [-webkit-touch-callout:none] focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-play-line focus-visible:outline-solid focus-visible:-outline-offset-3 disabled:cursor-default",
        locked && playPartStyles.relatedFace,
      )}
    >
      <svg
        viewBox="0 0 1 1"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full"
      >
        <g transform={`rotate(${turn * 90} .5 .5)`}>
          <g className="text-play-touch">
            <PipeFigure kind={kind} />
          </g>
          <g data-water="" className="text-play-own" opacity={watered ? 1 : 0}>
            <PipeFigure kind={kind} />
          </g>
        </g>
        {source && (
          <>
            <circle
              cx={0.5}
              cy={0.5}
              r={SOURCE_RADIUS}
              className="fill-play-own"
            />
            <path d={dropPath} className="fill-play-touch" />
          </>
        )}
      </svg>
      {overlay}
    </button>
  );
}

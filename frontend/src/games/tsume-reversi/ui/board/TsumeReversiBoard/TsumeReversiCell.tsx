import { type ReactNode, useCallback } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { OverlappingTapHandlers } from "@/components/touch-tap";
import {
  getTsumeReversiCellPosition,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import { TsumeReversiStone } from "@/games/tsume-reversi/ui/board/TsumeReversiBoard/TsumeReversiStone";
import { cn } from "@/lib/utils";

type TsumeReversiCellProps = {
  cellIndex: number;
  stone: TsumeReversiSide | null;
  last: boolean;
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

const stoneLabels = {
  black: "黒",
  white: "白",
} as const satisfies Record<TsumeReversiSide, string>;

export function TsumeReversiCell({
  cellIndex,
  stone,
  last,
  disabled,
  focusable,
  overlay,
  tapHandlers,
  onElementChange,
  onFocus,
}: TsumeReversiCellProps) {
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(cellIndex, element),
    [cellIndex, onElementChange],
  );
  const { row, column } = getTsumeReversiCellPosition(cellIndex);

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={`${row + 1}行${column + 1}列 ${stone === null ? "空き" : stoneLabels[stone]}`}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      {...tapHandlers}
      onFocus={() => onFocus(cellIndex)}
      className="relative min-h-0 min-w-0 touch-manipulation select-none outline-none [-webkit-touch-callout:none] focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-play-line focus-visible:outline-solid focus-visible:-outline-offset-3 disabled:cursor-default"
    >
      {stone !== null && <TsumeReversiStone side={stone} last={last} />}
      <span
        aria-hidden="true"
        data-rejection=""
        className={cn(
          "pointer-events-none absolute inset-0 border-(length:--border-width-play-wrong) opacity-0",
          playPartStyles.wrongOutline,
        )}
      />
      {overlay}
    </button>
  );
}

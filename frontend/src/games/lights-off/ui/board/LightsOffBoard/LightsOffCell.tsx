import { type ReactNode, useCallback } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { OverlappingTapHandlers } from "@/components/touch-tap";
import type { LightsOffCellPosition } from "@/games/lights-off/puzzle/board";
import { cn } from "@/lib/utils";

type LightsOffCellProps = {
  cellIndex: number;
  position: LightsOffCellPosition;
  lit: boolean;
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

export function LightsOffCell({
  cellIndex,
  position,
  lit,
  disabled,
  focusable,
  overlay,
  tapHandlers,
  onElementChange,
  onFocus,
}: LightsOffCellProps) {
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(cellIndex, element),
    [cellIndex, onElementChange],
  );

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={`${position.row + 1}行${position.column + 1}列 ${lit ? "点灯" : "消灯"}`}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      {...tapHandlers}
      onFocus={() => onFocus(cellIndex)}
      className="relative min-h-0 min-w-0 touch-manipulation select-none outline-none [-webkit-touch-callout:none] focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-play-line focus-visible:outline-solid focus-visible:-outline-offset-3 disabled:cursor-default"
    >
      <span
        aria-hidden="true"
        data-light=""
        className={cn(
          "pointer-events-none absolute inset-0",
          playPartStyles.touch,
          !lit && "opacity-0",
        )}
      />
      {overlay}
    </button>
  );
}

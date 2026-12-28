import { type ReactNode, useCallback } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { OverlappingTapHandlers } from "@/components/touch-tap";
import type { LightsOffCellPosition } from "@/games/lights-off/puzzle/board";
import { cn } from "@/lib/utils";

type LightsOffCellProps = {
  cellIndex: number;
  position: LightsOffCellPosition;
  lit: boolean;
  marked: boolean;
  /** 完成した盤で、最後に押したマスから何マス離れているか。完成していなければ `null`。 */
  clearDistance: number | null;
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
  marked,
  clearDistance,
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
      aria-label={[
        `${position.row + 1}行${position.column + 1}列`,
        lit ? "点灯" : "消灯",
        ...(marked ? ["点"] : []),
      ].join(" ")}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      {...tapHandlers}
      onFocus={() => onFocus(cellIndex)}
      className={cn(
        "group relative flex min-h-0 min-w-0 touch-manipulation select-none items-center justify-center outline-none disabled:cursor-default",
        lit && playPartStyles.touch,
      )}
    >
      {clearDistance !== null && (
        <span
          aria-hidden="true"
          data-clear-glow=""
          data-clear-distance={clearDistance}
          className={cn(
            "pointer-events-none absolute inset-0 opacity-0",
            playPartStyles.touch,
          )}
        />
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-play-line opacity-0 group-enabled:group-hover:opacity-10 group-enabled:group-active:opacity-25"
      />
      {marked && (
        <span
          aria-hidden="true"
          data-mark=""
          className="pointer-events-none relative size-[24%] rounded-full bg-play-own"
        />
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 inset-ring-play-line group-focus-visible:inset-ring-4"
      />
      {overlay}
    </button>
  );
}

import { type ReactNode, useCallback } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { OverlappingTapHandlers } from "@/components/touch-tap";
import type { LightsOffCellPosition } from "@/games/lights-off/puzzle/board";
import {
  getMoonlightArrivalMs,
  MOONLIGHT_BACKGROUND,
} from "@/games/lights-off/ui/board/clear/moonlight";
import { cn } from "@/lib/utils";

type LightsOffCellProps = {
  boardSize: number;
  cellIndex: number;
  position: LightsOffCellPosition;
  lit: boolean;
  marked: boolean;
  completed: boolean;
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
  boardSize,
  cellIndex,
  position,
  lit,
  marked,
  completed,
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
        ...(marked ? ["印"] : []),
      ].join(" ")}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      {...tapHandlers}
      onFocus={() => onFocus(cellIndex)}
      className="group relative min-h-0 min-w-0 touch-manipulation select-none outline-none [-webkit-touch-callout:none] disabled:cursor-default"
    >
      {/* 窓と窓の間を押しても受けるよう、隙間は押す所の内側に空ける。 */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[calc(var(--spacing-play-pieces)/2)] flex items-center justify-center overflow-hidden bg-(--window-dark)"
      >
        <span
          data-light=""
          className={cn(
            "absolute inset-0",
            playPartStyles.touch,
            !lit && "opacity-0",
          )}
        />
        <span className="absolute inset-0 bg-play-ground opacity-0 group-enabled:group-hover:opacity-20 group-enabled:group-active:opacity-40" />
        {completed && (
          <span
            data-moonlight=""
            className="absolute size-[100cqw] opacity-0"
            // どの窓にも盤と同じ大きさの帯を同じ位置に敷き、窓をまたいで1本の光に見せる。
            style={{
              left: `calc(${-position.column} * 100cqw / ${boardSize} - var(--spacing-play-pieces) / 2)`,
              top: `calc(${-position.row} * 100cqw / ${boardSize} - var(--spacing-play-pieces) / 2)`,
              backgroundImage: MOONLIGHT_BACKGROUND,
            }}
          />
        )}
        {marked && (
          <span
            data-mark=""
            data-gleam-ms={
              completed ? getMoonlightArrivalMs(boardSize, position) : undefined
            }
            className={cn(
              // 角丸の面は端が画素にそろえられ、縦と横の長さがずれる。円で切り抜くと、どの位置でも正円になる。
              "relative size-[calc(28%+2px)] [clip-path:circle(calc(50%-1px))]",
              completed ? "bg-play-touch" : "bg-(--window-mark)",
            )}
          />
        )}
        <span className="absolute inset-0 inset-ring-(--window-mark) group-focus-visible:inset-ring-4" />
      </span>
      {overlay}
    </button>
  );
}

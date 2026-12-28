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
  /** 窓に重ねる物。押しはマスへ通す。 */
  overlay?: ReactNode;
  tapHandlers: OverlappingTapHandlers;
  onElementChange: (
    cellIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
  onFocus: (cellIndex: number) => void;
};

/** 窓の左と上に空ける隙間。残りは右と下に空ける。半分ずつにすると窓の端が半端な px になり、動いている間だけ端や印がずれて見える。 */
const WINDOW_GAP_START = "1px";
const WINDOW_GAP_END = `calc(var(--spacing-play-pieces) - ${WINDOW_GAP_START})`;
const windowInsetStyle = {
  inset: `${WINDOW_GAP_START} ${WINDOW_GAP_END} ${WINDOW_GAP_END} ${WINDOW_GAP_START}`,
} as const;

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
        className="pointer-events-none absolute overflow-hidden bg-(--window-dark)"
        style={windowInsetStyle}
      >
        <span
          data-light=""
          className={cn(
            "absolute inset-0",
            playPartStyles.touch,
            !lit && "opacity-0",
          )}
        />
        {completed && (
          <span
            data-moonlight=""
            className="absolute size-[100cqw] opacity-0"
            // どの窓にも盤と同じ大きさの帯を同じ位置に敷き、窓をまたいで1本の光に見せる。
            style={{
              left: `calc(${-position.column} * 100cqw / ${boardSize} - ${WINDOW_GAP_START})`,
              top: `calc(${-position.row} * 100cqw / ${boardSize} - ${WINDOW_GAP_START})`,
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
              // 印の端も画素にそろえ、窓の真ん中からずらさない。
              "absolute inset-[round(36%-1px,1px)] [clip-path:circle(calc(50%-1px))]",
              completed ? "bg-play-touch" : "bg-(--window-mark)",
            )}
          />
        )}
        {/* 面に色を重ねると、点いた窓と消えた窓のほかの明るさに見え、印も読みにくくなるので、線だけで示す。キーボードで選んだ
            マスの太い枠と並ばないよう、キーボードで動かしている間は出さない。 */}
        <span className="absolute inset-1 inset-ring-(--window-mark) group-has-focus-visible/board:hidden group-enabled:group-hover:inset-ring-2 group-enabled:group-active:inset-ring-2" />
        <span className="absolute inset-0 inset-ring-(--window-mark) group-focus-visible:inset-ring-4" />
      </span>
      {overlay && (
        <span className="pointer-events-none absolute" style={windowInsetStyle}>
          {overlay}
        </span>
      )}
    </button>
  );
}

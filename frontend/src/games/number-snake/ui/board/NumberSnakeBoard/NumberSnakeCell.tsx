import { type ReactNode, useCallback } from "react";

import type { TapHandlers } from "@/components/touch-tap";
import {
  getNumberSnakeCellAccessibleName,
  type NumberSnakeCellView,
} from "@/games/number-snake/ui/board/cell-accessible-name";
import { cn } from "@/lib/utils";

type NumberSnakeCellProps = {
  row: number;
  column: number;
  cellIndex: number;
  view: NumberSnakeCellView;
  disabled: boolean;
  focusable: boolean;
  /** 押しをマスへ通す物にする。 */
  overlay?: ReactNode;
  tapHandlers: TapHandlers;
  onElementChange: (
    cellIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
  onFocus: (cellIndex: number) => void;
};

/** 離れた数字を赤くした後も、押すと外れる置いた数字を見分けられるよう、玉の塗りと縁の違いは残す。 */
function getBeadClassName({ given, separated }: NumberSnakeCellView): string {
  if (given) {
    return cn(
      "text-(--bead-given-ink)",
      separated ? "bg-(--bead-separated)" : "bg-(--bead-given)",
    );
  }
  return cn(
    "bg-(--bead-placed) inset-ring-2",
    separated
      ? "text-(--bead-separated) inset-ring-(--bead-separated)"
      : "text-(--bead-placed-ink) inset-ring-(--bead-placed-ink)",
  );
}

export function NumberSnakeCell({
  row,
  column,
  cellIndex,
  view,
  disabled,
  focusable,
  overlay,
  tapHandlers,
  onElementChange,
  onFocus,
}: NumberSnakeCellProps) {
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(cellIndex, element),
    [cellIndex, onElementChange],
  );

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={getNumberSnakeCellAccessibleName({ row, column }, view)}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onPointerUp={tapHandlers.onPointerUp}
      onClick={tapHandlers.onClick}
      onFocus={() => onFocus(cellIndex)}
      data-separated={view.separated || undefined}
      className="group relative flex min-h-0 min-w-0 touch-manipulation select-none items-center justify-center outline-none disabled:cursor-default"
    >
      {view.number === null ? (
        <span
          aria-hidden="true"
          className="size-[34%] rounded-full bg-(--bead-socket) group-enabled:group-hover:size-[44%] group-enabled:group-active:size-[56%]"
        />
      ) : (
        <span
          aria-hidden="true"
          data-bead={view.number}
          className={cn(
            "flex size-[74%] items-center justify-center rounded-full font-bold font-sans text-[calc(var(--number-snake-cell-size)*0.4)] tabular-nums leading-none tracking-tighter",
            getBeadClassName(view),
          )}
        >
          {view.number}
        </span>
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[3%] rounded-[24%] inset-ring-(--bead-focus) group-focus-visible:inset-ring-3"
      />
      {overlay}
    </button>
  );
}

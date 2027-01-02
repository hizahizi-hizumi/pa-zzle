import type { CSSProperties, ReactNode } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { useTouchTap } from "@/components/touch-tap";
import type { NumberPyramidCellPosition } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidMemo } from "@/games/number-pyramid/puzzle/state";
import { getNumberPyramidCellAccessibleName } from "@/games/number-pyramid/ui/board/cell-accessible-name";
import { NumberPyramidCellMemo } from "@/games/number-pyramid/ui/board/NumberPyramidCellMemo";
import { cn } from "@/lib/utils";

type NumberPyramidCellProps = {
  position: NumberPyramidCellPosition;
  value: number | null;
  clue: boolean;
  memo: NumberPyramidMemo;
  selected: boolean;
  violating: boolean;
  disabled: boolean;
  overlay: ReactNode;
  style: CSSProperties;
  onSelect: () => void;
};

export function NumberPyramidCell({
  position,
  value,
  clue,
  memo,
  selected,
  violating,
  disabled,
  overlay,
  style,
  onSelect,
}: NumberPyramidCellProps) {
  const { getTapHandlers } = useTouchTap();

  return (
    <button
      type="button"
      aria-label={getNumberPyramidCellAccessibleName({
        position,
        value,
        clue,
        memo,
        violating,
      })}
      aria-pressed={selected}
      aria-invalid={violating || undefined}
      data-pyramid-row={position.row}
      disabled={disabled}
      style={style}
      className={cn(
        "relative flex min-h-0 min-w-0 items-center justify-center outline-none focus-visible:z-1 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring",
        value !== null && value >= 100
          ? "text-[calc(var(--number-pyramid-cell)*0.4)]"
          : "text-[calc(var(--number-pyramid-cell)*0.5)]",
        clue ? playPartStyles.given : playPartStyles.own,
        selected && playPartStyles.selectedFace,
        violating &&
          (clue
            ? playPartStyles.wrong
            : [
                playPartStyles.wrongFace,
                playPartStyles.onFilledFace,
                selected && "inset-ring-3 inset-ring-play-selected",
              ]),
        "leading-none",
      )}
      {...getTapHandlers(onSelect)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0",
          playPartStyles.boardEdge,
        )}
      />
      {value === null ? (
        <NumberPyramidCellMemo row={position.row} memo={memo} />
      ) : (
        <span data-pyramid-number="">{value}</span>
      )}
      {overlay}
    </button>
  );
}

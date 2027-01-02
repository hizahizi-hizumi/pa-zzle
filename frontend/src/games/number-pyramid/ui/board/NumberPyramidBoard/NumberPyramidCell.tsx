import type { CSSProperties, ReactNode } from "react";

import { playFigureProportions } from "@/components/play-figure-proportions";
import { playPartStyles } from "@/components/play-part-styles";
import { useTouchTap } from "@/components/touch-tap";
import type { NumberPyramidCellPosition } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidMemo } from "@/games/number-pyramid/puzzle/state";
import { getNumberPyramidCellAccessibleName } from "@/games/number-pyramid/ui/board/cell-accessible-name";
import {
  getNumberPyramidCellToneClassName,
  getNumberPyramidSmallCellNumberClassName,
} from "@/games/number-pyramid/ui/board/cell-tone";
import { NumberPyramidCellMemo } from "@/games/number-pyramid/ui/board/NumberPyramidBoard/NumberPyramidCell/NumberPyramidCellMemo";
import type { NumberPyramidNumberSource } from "@/games/number-pyramid/ui/board/number-source";
import { cn } from "@/lib/utils";

type NumberPyramidCellProps = {
  cellIndex: number;
  baseSize: number;
  position: NumberPyramidCellPosition;
  value: number | null;
  source: NumberPyramidNumberSource;
  memo: NumberPyramidMemo;
  selected: boolean;
  violating: boolean;
  focusable: boolean;
  disabled: boolean;
  overlay: ReactNode;
  style: CSSProperties;
  onSelect: () => void;
};

/** 3桁の数がマスの左右に触れない大きさ。 */
const THREE_DIGIT_FONT_SIZE = 0.42;

export function NumberPyramidCell({
  cellIndex,
  baseSize,
  position,
  value,
  source,
  memo,
  selected,
  violating,
  focusable,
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
        source,
        memo,
        violating,
      })}
      aria-pressed={selected}
      aria-invalid={violating || undefined}
      data-pyramid-cell={cellIndex}
      tabIndex={focusable ? 0 : -1}
      disabled={disabled}
      style={style}
      className={cn(
        "relative flex min-h-0 min-w-0 items-center justify-center outline-none focus-visible:z-1 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring",
        getNumberPyramidCellToneClassName({ source, selected, violating }),
      )}
      {...getTapHandlers(onSelect)}
    >
      <span
        aria-hidden="true"
        // 隣のマスと同じ境目に線を重ねないよう、左と上だけを引き、盤の右端と下端だけを足す。
        className={cn(
          "pointer-events-none absolute inset-0 border-t-(length:--border-width-play-rule) border-l-(length:--border-width-play-rule)",
          playPartStyles.rule,
          position.column === baseSize - position.row - 1 &&
            "border-r-(length:--border-width-play-rule)",
          position.row === 0 && "border-b-(length:--border-width-play-rule)",
        )}
      />
      {/* マスの幅から字の大きさと太さを決めるための入れ物。 */}
      <span className="grid size-full place-items-center [container-type:inline-size]">
        {value === null ? (
          <NumberPyramidCellMemo row={position.row} memo={memo} />
        ) : (
          <span
            data-pyramid-number=""
            className={cn(
              "leading-none",
              getNumberPyramidSmallCellNumberClassName({ source, violating }),
            )}
            style={{
              fontSize: `${
                (value >= 100
                  ? THREE_DIGIT_FONT_SIZE
                  : playFigureProportions.clueFontSize) * 100
              }cqw`,
            }}
          >
            {value}
          </span>
        )}
      </span>
      {overlay}
    </button>
  );
}

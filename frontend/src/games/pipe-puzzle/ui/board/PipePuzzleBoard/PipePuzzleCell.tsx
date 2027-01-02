import { type ReactNode, useCallback } from "react";

import type { CellPressHandlers } from "@/games/pipe-puzzle/ui/board/use-cell-press";
import { cn } from "@/lib/utils";

type PipePuzzleCellProps = {
  cellIndex: number;
  accessibleName: string;
  disabled: boolean;
  focusable: boolean;
  allowsScroll: boolean;
  /** 押しをマスへ通す物にする。 */
  overlay?: ReactNode;
  pressHandlers: CellPressHandlers;
  onElementChange: (
    cellIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
  onFocus: (cellIndex: number) => void;
};

/** パイプは盤の図が描くので、押す所とフォーカスだけを持つ。 */
export function PipePuzzleCell({
  cellIndex,
  accessibleName,
  disabled,
  focusable,
  allowsScroll,
  overlay,
  pressHandlers,
  onElementChange,
  onFocus,
}: PipePuzzleCellProps) {
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(cellIndex, element),
    [cellIndex, onElementChange],
  );

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={accessibleName}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      {...pressHandlers}
      onFocus={() => onFocus(cellIndex)}
      className={cn(
        "relative min-h-0 min-w-0 select-none outline-none [-webkit-touch-callout:none] focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-play-line focus-visible:outline-solid focus-visible:-outline-offset-3 disabled:cursor-default",
        // 長押しと、押したまま指が少しずれた押しを、ブラウザにスクロールとして取らせない。
        allowsScroll ? "touch-manipulation" : "touch-none",
      )}
    >
      {overlay}
    </button>
  );
}

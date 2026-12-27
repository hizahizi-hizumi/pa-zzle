import { type ReactNode, type Ref, useCallback } from "react";

import type { ShikakuCellPosition } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";
import { getShikakuCellAccessibleName } from "@/games/shikaku/ui/board/cell-accessible-name";

type ShikakuCellProps = {
  cellIndex: number;
  position: ShikakuCellPosition;
  clue: number | null;
  rectangle: ShikakuDrawnRectangle | null;
  disabled: boolean;
  focusable: boolean;
  overlay: ReactNode;
  onElementChange: (
    cellIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
  onPress: (cellIndex: number) => void;
  onFocus: (cellIndex: number) => void;
};

export function ShikakuCell({
  cellIndex,
  position,
  clue,
  rectangle,
  disabled,
  focusable,
  overlay,
  onElementChange,
  onPress,
  onFocus,
}: ShikakuCellProps) {
  const ref: Ref<HTMLButtonElement> = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(cellIndex, element),
    [cellIndex, onElementChange],
  );

  return (
    <button
      ref={ref}
      type="button"
      aria-label={getShikakuCellAccessibleName(position, clue, rectangle)}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onClick={(event) => {
        // 指とマウスの押しは盤面のポインターの処理が受けるので、ここではキーボードの押しだけを受ける。
        if (event.detail === 0) {
          onPress(cellIndex);
        }
      }}
      onFocus={() => onFocus(cellIndex)}
      className="relative min-h-0 min-w-0 cursor-crosshair select-none outline-none disabled:cursor-default focus-visible:inset-ring-3 focus-visible:inset-ring-play-line focus-visible:inset-shadow-[0_0_0_5px_var(--play-touch)]"
    >
      {overlay}
    </button>
  );
}

import { type ReactNode, useCallback } from "react";

import {
  getNumberSnakeCellAccessibleName,
  type NumberSnakeCellView,
} from "@/games/number-snake/ui/board/cell-accessible-name";
import {
  NumberSnakeNumber,
  type NumberSnakeNumberProps,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeCell/NumberSnakeNumber";
import { cn } from "@/lib/utils";

/** つながりから決まる、数字の姿。 */
export type NumberSnakeCellFigure = Pick<
  NumberSnakeNumberProps,
  "connected" | "end" | "completed"
>;

type NumberSnakeCellProps = {
  row: number;
  column: number;
  cellIndex: number;
  view: NumberSnakeCellView;
  /** 数字の無いマスでは `null`。 */
  figure: NumberSnakeCellFigure | null;
  /** 選んでいる数字の、前か後ろでいちばん近い数字か。 */
  ringed: boolean;
  disabled: boolean;
  focusable: boolean;
  locksTouchScroll: boolean;
  /** 押しをマスへ通す物にする。 */
  overlay?: ReactNode;
  onPress: (cellIndex: number) => void;
  onElementChange: (
    cellIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
  onFocus: (cellIndex: number) => void;
};

export function NumberSnakeCell({
  row,
  column,
  cellIndex,
  view,
  figure,
  ringed,
  disabled,
  focusable,
  locksTouchScroll,
  overlay,
  onPress,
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
      onClick={(event) => {
        // 指とマウスの押しは盤面が受けるので、キーボードの押しだけを受ける。
        if (event.detail === 0) {
          onPress(cellIndex);
        }
      }}
      onFocus={() => onFocus(cellIndex)}
      data-separated={view.separated || undefined}
      className={cn(
        "group relative flex min-h-0 min-w-0 items-center justify-center outline-none disabled:cursor-default",
        locksTouchScroll && "touch-none",
      )}
    >
      {view.number === null || figure === null ? (
        <span
          aria-hidden="true"
          className="size-[18%] rounded-full bg-(--snake-empty) group-enabled:group-active:size-[60%] group-enabled:group-hover:bg-(--snake-body) group-enabled:group-active:bg-(--snake-body)"
        />
      ) : (
        <NumberSnakeNumber
          number={view.number}
          given={view.given}
          separated={view.separated}
          ringed={ringed}
          {...figure}
        />
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[3%] rounded-[24%] inset-ring-(--snake-focus) group-focus-visible:inset-ring-3"
      />
      {overlay}
    </button>
  );
}

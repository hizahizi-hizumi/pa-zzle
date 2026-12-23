import { type ReactNode, useCallback } from "react";

import {
  getNumberSnakeCellAccessibleName,
  type NumberSnakeCellView,
} from "@/games/number-snake/ui/board/cell-accessible-name";
import { NumberSnakeBead } from "@/games/number-snake/ui/NumberSnakeBead";
import { cn } from "@/lib/utils";

type NumberSnakeCellProps = {
  row: number;
  column: number;
  cellIndex: number;
  view: NumberSnakeCellView;
  /** 選んでいる数字の、前か後ろでいちばん近い数字か。 */
  ringed: boolean;
  /** 玉とくぼみを描くか。試作の世界では、盤面の下の絵が描く。 */
  drawn: boolean;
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
  ringed,
  drawn,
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
        "group relative flex min-h-0 min-w-0 items-center justify-center text-[calc(var(--number-snake-cell-size)*0.42)] outline-none disabled:cursor-default",
        locksTouchScroll && "touch-none",
      )}
    >
      {!drawn ? (
        <span
          aria-hidden="true"
          className={cn(
            "size-[56%] rounded-full",
            view.number === null && "group-enabled:group-active:bg-white/40",
          )}
        />
      ) : view.number === null ? (
        <span
          aria-hidden="true"
          className="size-[46%] rounded-full bg-(--bead-hollow) shadow-[inset_0_0.1em_0.16em_rgb(70_45_10/0.4)] group-enabled:group-active:size-[64%] group-enabled:group-hover:bg-[color-mix(in_oklab,var(--bead-hollow),var(--bead-cord)_35%)]"
        />
      ) : (
        <span className="size-[90%]">
          <NumberSnakeBead
            number={view.number}
            given={view.given}
            separated={view.separated}
            ringed={ringed}
          />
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

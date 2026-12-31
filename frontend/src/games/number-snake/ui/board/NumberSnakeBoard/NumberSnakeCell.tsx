import { type ReactNode, useCallback } from "react";

import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { BoardPoint } from "@/games/number-snake/ui/board/board-geometry";
import {
  getNumberSnakeCellAccessibleName,
  type NumberSnakeCellView,
} from "@/games/number-snake/ui/board/cell-accessible-name";
import { NumberSnakeNumber } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeCell/NumberSnakeNumber";
import { cn } from "@/lib/utils";

type NumberSnakeCellProps = {
  row: number;
  column: number;
  cellIndex: number;
  view: NumberSnakeCellView;
  /** 1か最後の数字のマスか。 */
  atEnd: boolean;
  /** 次に置く数字の前後でいちばん近い数字のマスか。 */
  nearestToSelected: boolean;
  /** 1匹につながった蛇の胴に数字を載せる所の、マスの中心からのずれ。つながるまでは `null`。 */
  completedOffset: BoardPoint | null;
  disabled: boolean;
  focusable: boolean;
  locksTouchScroll: boolean;
  spotlit: boolean;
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
  atEnd,
  nearestToSelected,
  completedOffset,
  disabled,
  focusable,
  locksTouchScroll,
  spotlit,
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
      {view.number === null ? (
        <span
          aria-hidden="true"
          className="size-[18%] rounded-full group-enabled:group-active:size-[60%] group-enabled:group-hover:bg-play-touch group-enabled:group-active:bg-play-touch"
        />
      ) : (
        <NumberSnakeNumber
          key={view.number}
          number={view.number}
          atEnd={atEnd}
          given={view.given}
          separated={view.separated}
          nearestToSelected={nearestToSelected}
          completedOffset={completedOffset}
        />
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 inset-ring-(--snake-focus) group-focus-visible:inset-ring-3"
      />
      <TutorialSpotlight
        active={spotlit}
        // 角を斜めに通る線を見せない。しっぽと頭は、先が角まで届くので四角いまま見せる。
        className={cn("inset-0", !atEnd && "rounded-full")}
      />
      {overlay}
    </button>
  );
}

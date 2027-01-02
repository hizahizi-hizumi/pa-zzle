import { type ReactNode, useCallback } from "react";

import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import type { TentsCellView } from "@/games/tents/session/session";
import { getTentsCellAccessibleName } from "@/games/tents/ui/board/accessible-name";
import { TentsCellFace } from "@/games/tents/ui/board/TentsBoard/TentsCell/TentsCellFace";

export const TENTS_CELL_INDEX_ATTRIBUTE = "data-cell-index";

type TentsCellProps = {
  row: number;
  column: number;
  cellIndex: number;
  view: TentsCellView;
  /** 完成したときに、組の木とテントを一緒に動かすまでの時間。 */
  clearDelayMs?: number;
  completed: boolean;
  disabled: boolean;
  focusable: boolean;
  spotlit: boolean;
  justPressed: boolean;
  /** 押しをマスへ通す物にする。 */
  overlay?: ReactNode;
  onElementChange: (
    cellIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
  onKeyPress: (cellIndex: number) => void;
  onFocus: (cellIndex: number) => void;
  onPointerLeave: () => void;
};

export function TentsCell({
  row,
  column,
  cellIndex,
  view,
  clearDelayMs,
  completed,
  disabled,
  focusable,
  spotlit,
  justPressed,
  overlay,
  onElementChange,
  onKeyPress,
  onFocus,
  onPointerLeave,
}: TentsCellProps) {
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(cellIndex, element),
    [cellIndex, onElementChange],
  );
  const tree = view.square === "tree";

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={getTentsCellAccessibleName({ row, column }, view)}
      aria-disabled={tree || undefined}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onClick={(event) => {
        // 指とマウスは盤面が受ける。ここで受けるのは、Enter と Space が送る click だけ。
        if (event.detail === 0) {
          onKeyPress(cellIndex);
        }
      }}
      onFocus={() => onFocus(cellIndex)}
      onPointerLeave={onPointerLeave}
      {...{ [TENTS_CELL_INDEX_ATTRIBUTE]: cellIndex }}
      data-just-pressed={justPressed || undefined}
      data-violated={view.violations.length > 0 || undefined}
      className="group relative min-h-0 min-w-0 outline-none disabled:cursor-default aria-disabled:cursor-default"
      // 盤面の外の数字の列と行の分だけ、1つずらして置く。
      style={{ gridRow: row + 2, gridColumn: column + 2 }}
    >
      <TentsCellFace
        view={view}
        clearDelayMs={clearDelayMs}
        completed={completed}
      />
      <span
        aria-hidden="true"
        data-press-mark=""
        className="pointer-events-none absolute inset-0 bg-play-line/25 opacity-0 inset-ring-play-given group-focus-visible:inset-ring-4 group-focus-visible:opacity-100 group-enabled:group-not-aria-disabled:group-not-data-just-pressed:group-hover:opacity-60 group-enabled:group-not-aria-disabled:group-active:opacity-100"
      />
      <TutorialSpotlight active={spotlit} className="inset-0" />
      {overlay}
    </button>
  );
}

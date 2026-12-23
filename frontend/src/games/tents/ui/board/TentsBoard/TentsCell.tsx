import { type ReactNode, useCallback } from "react";

import { useCellSecondaryClick } from "@/components/cell-secondary-click";
import type { TapHandlers } from "@/components/touch-tap";
import type { TentsCellView } from "@/games/tents/session/session";
import { getTentsCellAccessibleName } from "@/games/tents/ui/board/accessible-name";
import { TentsCellFace } from "@/games/tents/ui/board/TentsCellFace";

type TentsCellProps = {
  row: number;
  column: number;
  cellIndex: number;
  view: TentsCellView;
  tentClearStep: number | null;
  disabled: boolean;
  focusable: boolean;
  /** 押しをマスへ通す物にする。 */
  overlay?: ReactNode;
  tapHandlers: TapHandlers;
  onElementChange: (
    cellIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
  onCycleBackward: (cellIndex: number) => void;
  onFocus: (cellIndex: number) => void;
};

export function TentsCell({
  row,
  column,
  cellIndex,
  view,
  tentClearStep,
  disabled,
  focusable,
  overlay,
  tapHandlers,
  onElementChange,
  onCycleBackward,
  onFocus,
}: TentsCellProps) {
  const { handlePointerDown, handleContextMenu } = useCellSecondaryClick();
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
      onPointerUp={tapHandlers.onPointerUp}
      onClick={tapHandlers.onClick}
      onContextMenu={(event) =>
        handleContextMenu(event, () => {
          if (!disabled && !tree) {
            onCycleBackward(cellIndex);
          }
        })
      }
      onPointerDown={handlePointerDown}
      onFocus={() => onFocus(cellIndex)}
      data-violated={view.violations.length > 0 || undefined}
      className="group relative min-h-0 min-w-0 touch-manipulation select-none outline-none disabled:cursor-default aria-disabled:cursor-default"
      // 盤面の外の数字の列と行の分だけ、1つずらして置く。
      style={{ gridRow: row + 2, gridColumn: column + 2 }}
    >
      <TentsCellFace view={view} tentClearStep={tentClearStep} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-(--camp-press) opacity-0 inset-ring-(--camp-number) group-focus-visible:inset-ring-4 group-focus-visible:opacity-100 group-enabled:group-not-aria-disabled:group-hover:opacity-60 group-enabled:group-not-aria-disabled:group-active:opacity-100"
      />
      {overlay}
    </button>
  );
}

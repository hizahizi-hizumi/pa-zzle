import { type ReactNode, useCallback } from "react";

import { useCellSecondaryClick } from "@/components/cell-secondary-click";
import { playPartStyles } from "@/components/play-part-styles";
import type { TapHandlers } from "@/components/touch-tap";
import type { LightUpCellView } from "@/games/light-up/session/session";
import type { CellSightBands } from "@/games/light-up/ui/board/camera-sight";
import { getLightUpCellAccessibleName } from "@/games/light-up/ui/board/cell-accessible-name";
import {
  AFTER_CLEAR_ATTRIBUTE,
  getBeforeClearAttributes,
} from "@/games/light-up/ui/board/clear/before-clear-attribute";
import { LitFloor } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell/LitFloor";
import { PlacedPart } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell/PlacedPart";
import {
  arrivingAttributes,
  leavingAttributes,
} from "@/games/light-up/ui/board/play-change-motion";
import {
  clueStateTimingClassName,
  violatedFaceTimingClassName,
} from "@/games/light-up/ui/board/violation-mark-timing";
import { cn } from "@/lib/utils";

export type LightUpPreviousCell = {
  /** 手ごとに変える。 */
  id: number;
  view: LightUpCellView;
  sights: CellSightBands;
};

type LightUpCellProps = {
  row: number;
  column: number;
  cellIndex: number;
  view: LightUpCellView;
  sights: CellSightBands;
  /** 直前の1手で替わる前の姿。 */
  previous: LightUpPreviousCell | null;
  completed: boolean;
  disabled: boolean;
  focusable: boolean;
  /** 押しをマスへ通す物にする。 */
  overlay?: ReactNode;
  tapHandlers: TapHandlers;
  onElementChange: (
    cellIndex: number,
    element: HTMLButtonElement | null,
  ) => void;
  onSecondaryPress: (cellIndex: number) => void;
  onFocus: (cellIndex: number) => void;
};

const cellButtonClassName =
  "touch-manipulation select-none outline-none disabled:cursor-default aria-disabled:cursor-default";

const clueClassName = cn(
  playPartStyles.onFilledFace,
  "absolute inset-0 flex items-center justify-center text-(length:--light-up-clue-size) leading-none",
);

const pressLayerClassName =
  "pointer-events-none absolute inset-0 bg-(--blueprint-press) opacity-0 group-enabled:group-not-aria-disabled:group-hover:opacity-60 group-enabled:group-not-aria-disabled:group-active:opacity-100";

export function LightUpCell({
  row,
  column,
  cellIndex,
  view,
  sights,
  previous,
  completed,
  disabled,
  focusable,
  overlay,
  tapHandlers,
  onElementChange,
  onSecondaryPress,
  onFocus,
}: LightUpCellProps) {
  const { handlePointerDown, handleContextMenu } = useCellSecondaryClick();
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(cellIndex, element),
    [cellIndex, onElementChange],
  );
  const black = view.square.kind === "black";
  const placementChanged =
    previous !== null && previous.view.placement !== view.placement;
  const clue = view.square.kind === "black" ? view.square.clue : null;
  const violated = view.conflicting || view.clueState === "over";
  // 0 はちょうどのまま始まるので、薄くするのは 1 以上の数字だけ。
  const exact = clue !== null && clue > 0 && view.clueState === "exact";

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={getLightUpCellAccessibleName({ row, column }, view)}
      aria-disabled={black || undefined}
      disabled={disabled}
      tabIndex={focusable ? 0 : -1}
      onPointerUp={tapHandlers.onPointerUp}
      onClick={tapHandlers.onClick}
      onContextMenu={(event) =>
        handleContextMenu(event, () => {
          if (!disabled && !black) {
            onSecondaryPress(cellIndex);
          }
        })
      }
      onPointerDown={handlePointerDown}
      onFocus={() => onFocus(cellIndex)}
      data-violated={violated || undefined}
      data-exact={exact || undefined}
      className={cn(
        "group relative flex min-h-0 min-w-0 items-center justify-center",
        cellButtonClassName,
        black && "bg-play-fixed",
      )}
    >
      <LitFloor
        lit={view.lit}
        sights={sights}
        previous={
          previous && {
            id: previous.id,
            lit: previous.view.lit,
            sights: previous.sights,
          }
        }
        completed={completed}
      />
      {view.placement === "mark" && (
        <span
          {...getBeforeClearAttributes(completed)}
          className="pointer-events-none absolute inset-0"
        >
          <PlacedPart
            placement="mark"
            motionAttributes={placementChanged ? arrivingAttributes : undefined}
          />
        </span>
      )}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 bg-play-wrong",
          violatedFaceTimingClassName,
        )}
      />
      <span aria-hidden="true" className={pressLayerClassName} />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 group-focus-visible:inset-ring-4",
          black ? "inset-ring-play-touch" : "inset-ring-play-line",
        )}
      />
      {clue !== null && (
        <span
          aria-hidden="true"
          {...getBeforeClearAttributes(completed)}
          className={cn(clueClassName, clueStateTimingClassName)}
        >
          {clue}
        </span>
      )}
      {clue !== null && completed && (
        <span
          aria-hidden="true"
          {...{ [AFTER_CLEAR_ATTRIBUTE]: "" }}
          className={cn(clueClassName, "text-(--blueprint-exact-clue)")}
        >
          {clue}
        </span>
      )}
      {view.placement === "bulb" && (
        <PlacedPart
          placement="bulb"
          motionAttributes={placementChanged ? arrivingAttributes : undefined}
        />
      )}
      {placementChanged && (
        <PlacedPart
          key={`leaving-${previous.id}`}
          placement={previous.view.placement}
          motionAttributes={leavingAttributes}
        />
      )}
      {overlay}
    </button>
  );
}

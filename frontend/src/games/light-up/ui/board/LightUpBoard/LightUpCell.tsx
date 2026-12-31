import { type ReactNode, useCallback } from "react";

import { useCellSecondaryClick } from "@/components/cell-secondary-click";
import { playPartStyles } from "@/components/play-part-styles";
import type { TapHandlers } from "@/components/touch-tap";
import type { LightUpCellView } from "@/games/light-up/session/session";
import {
  type CellSightBands,
  type SightAxis,
  type SightBand,
  sightAxes,
} from "@/games/light-up/ui/board/camera-sight";
import { getLightUpCellAccessibleName } from "@/games/light-up/ui/board/cell-accessible-name";
import { LightUpCamera } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell/LightUpCamera";
import { NoCameraMark } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell/NoCameraMark";
import {
  clueStateTimingClassName,
  violatedFaceTimingClassName,
} from "@/games/light-up/ui/board/violation-mark-timing";
import { clearChangeTransitionStyle } from "@/games/play-motion";
import { cn } from "@/lib/utils";

type LightUpCellProps = {
  row: number;
  column: number;
  cellIndex: number;
  view: LightUpCellView;
  sights: CellSightBands;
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
  onCycleBackward: (cellIndex: number) => void;
  onFocus: (cellIndex: number) => void;
};

const cellButtonClassName =
  "touch-manipulation select-none outline-none disabled:cursor-default aria-disabled:cursor-default";

const pressLayerClassName =
  "pointer-events-none absolute inset-0 bg-(--blueprint-press) opacity-0 group-enabled:group-not-aria-disabled:group-hover:opacity-60 group-enabled:group-not-aria-disabled:group-active:opacity-100";

const sightBandClassNames = {
  horizontal: {
    base: "inset-y-[18%]",
    start: { through: "left-0", camera: "left-1/2" },
    end: { through: "right-0", camera: "right-1/2" },
  },
  vertical: {
    base: "inset-x-[18%]",
    start: { through: "top-0", camera: "top-1/2" },
    end: { through: "bottom-0", camera: "bottom-1/2" },
  },
} as const satisfies Record<
  SightAxis,
  {
    base: string;
    start: Record<SightBand["start"], string>;
    end: Record<SightBand["end"], string>;
  }
>;

export function LightUpCell({
  row,
  column,
  cellIndex,
  view,
  sights,
  completed,
  disabled,
  focusable,
  overlay,
  tapHandlers,
  onElementChange,
  onCycleBackward,
  onFocus,
}: LightUpCellProps) {
  const { handlePointerDown, handleContextMenu } = useCellSecondaryClick();
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => onElementChange(cellIndex, element),
    [cellIndex, onElementChange],
  );
  const black = view.square.kind === "black";
  const marked = view.placement === "mark";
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
            onCycleBackward(cellIndex);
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
      {view.lit && (
        <span
          aria-hidden="true"
          data-lit-layer=""
          className="pointer-events-none absolute inset-0"
        >
          <span className="absolute inset-0 bg-(--blueprint-covered-floor)" />
          <span
            data-clear="vanish"
            className="absolute inset-0 in-data-completed:opacity-0"
          >
            {sightAxes.map(function renderSight(axis) {
              const band = sights[axis];
              const classNames = sightBandClassNames[axis];
              return (
                band && (
                  <span
                    key={axis}
                    className={cn(
                      "absolute bg-(--blueprint-sight)",
                      classNames.base,
                      classNames.start[band.start],
                      classNames.end[band.end],
                    )}
                  />
                )
              );
            })}
          </span>
        </span>
      )}
      {marked && <NoCameraMark />}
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
          className={cn(
            playPartStyles.onFilledFace,
            "relative text-(length:--light-up-clue-size) leading-none",
            clueStateTimingClassName,
            completed &&
              "text-(--blueprint-exact-clue) motion-reduce:transition-none",
          )}
          style={completed ? clearChangeTransitionStyle : undefined}
        >
          {clue}
        </span>
      )}
      {view.placement === "bulb" && (
        <span className="relative size-full">
          <LightUpCamera />
        </span>
      )}
      {overlay}
    </button>
  );
}

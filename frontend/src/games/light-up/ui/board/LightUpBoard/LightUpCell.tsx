import { type ReactNode, useCallback } from "react";

import { useCellSecondaryClick } from "@/components/cell-secondary-click";
import type { TapHandlers } from "@/components/touch-tap";
import type { LightUpCellView } from "@/games/light-up/session/session";
import type {
  CellSights,
  SightAxis,
  SightBand,
} from "@/games/light-up/ui/board/camera-sight";
import { getLightUpCellAccessibleName } from "@/games/light-up/ui/board/cell-accessible-name";
import { LightUpCamera } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell/LightUpCamera";
import {
  clueStateTimingClassName,
  violationMarkTimingClassName,
} from "@/games/light-up/ui/board/violation-mark-timing";
import { cn } from "@/lib/utils";

type LightUpCellProps = {
  row: number;
  column: number;
  cellIndex: number;
  view: LightUpCellView;
  sights: CellSights;
  bulbClearStep: number | null;
  floorClearStep: number | null;
  disabled: boolean;
  focusable: boolean;
  /** マスの上に重ねる物。押しを通す物にする。 */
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
  "touch-manipulation select-none outline-none focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-3 disabled:cursor-default aria-disabled:cursor-default";

const pressLayerClassName =
  "pointer-events-none absolute inset-0 opacity-0 group-focus-visible:opacity-100 group-enabled:group-not-aria-disabled:group-hover:opacity-60 group-enabled:group-not-aria-disabled:group-active:opacity-100";

const sightBandClassNames = {
  horizontal: {
    base: "inset-y-[18%]",
    start: { reach: "left-0", stop: "left-[10%]", camera: "left-1/2" },
    end: { reach: "right-0", stop: "right-[10%]", camera: "right-1/2" },
  },
  vertical: {
    base: "inset-x-[18%]",
    start: { reach: "top-0", stop: "top-[10%]", camera: "top-1/2" },
    end: { reach: "bottom-0", stop: "bottom-[10%]", camera: "bottom-1/2" },
  },
} as const satisfies Record<
  SightAxis,
  {
    base: string;
    start: Record<SightBand["start"], string>;
    end: Record<SightBand["end"], string>;
  }
>;

const sightAxes = ["horizontal", "vertical"] as const;

export function LightUpCell({
  row,
  column,
  cellIndex,
  view,
  sights,
  bulbClearStep,
  floorClearStep,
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
        black ? "bg-(--blueprint-wall)" : "bg-(--blueprint-blind-floor)",
        view.lit
          ? "outline-(--blueprint-camera)"
          : "outline-(--blueprint-line)",
        // 完成演出でカメラがふくらみ、隣のマスへはみ出す。
        view.placement === "bulb" && "in-data-clearing:z-10",
      )}
    >
      {view.lit && (
        <span
          aria-hidden="true"
          data-lit-layer=""
          data-clear-part="floor"
          data-clear-step={floorClearStep ?? undefined}
          className="pointer-events-none absolute inset-0 bg-(--blueprint-covered-floor) in-data-completed:bg-(--blueprint-completed-floor)"
        />
      )}
      {sightAxes.map(function renderSight(axis) {
        const band = sights[axis];
        const classNames = sightBandClassNames[axis];
        return (
          band && (
            <span
              key={axis}
              aria-hidden="true"
              data-sight={axis}
              data-clear-part="sight"
              data-clear-step={floorClearStep ?? undefined}
              className={cn(
                "pointer-events-none absolute bg-(--blueprint-sight) in-data-completed:opacity-0",
                classNames.base,
                classNames.start[band.start],
                classNames.end[band.end],
              )}
            />
          )
        );
      })}
      {!black && (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 border-r border-b",
            view.lit
              ? "border-(--blueprint-covered-grid)"
              : "border-(--blueprint-blind-grid)",
          )}
        />
      )}
      <span
        aria-hidden="true"
        className={cn(
          pressLayerClassName,
          view.lit
            ? "bg-(--blueprint-press-covered)"
            : "bg-(--blueprint-press)",
        )}
      />
      {clue !== null && (
        <span
          aria-hidden="true"
          className={cn(
            "relative font-bold font-mono text-(--blueprint-line) text-[calc(var(--light-up-cell-size)*0.58)] leading-none",
            clueStateTimingClassName,
          )}
        >
          {clue}
        </span>
      )}
      {view.placement === "bulb" && (
        <span
          data-bulb=""
          data-clear-part="camera"
          data-clear-step={bulbClearStep ?? undefined}
          className="relative size-full will-change-transform"
        >
          <LightUpCamera tone="normal" lampStep={bulbClearStep} />
          <span
            className={cn("absolute inset-0", violationMarkTimingClassName)}
          >
            <LightUpCamera tone="violated" />
          </span>
        </span>
      )}
      {view.placement === "mark" && (
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 size-full",
            view.lit
              ? "stroke-(--blueprint-mark-covered)"
              : "stroke-(--blueprint-mark-blind)",
          )}
        >
          <path
            d="M39 39 61 61M61 39 39 61"
            strokeWidth={6}
            strokeLinecap="round"
          />
        </svg>
      )}
      {overlay}
    </button>
  );
}

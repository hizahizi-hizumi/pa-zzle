import { type ReactNode, useCallback } from "react";

import { useCellSecondaryClick } from "@/components/cell-secondary-click";
import type { TapHandlers } from "@/components/touch-tap";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { getLightUpCellAccessibleName } from "@/games/light-up/ui/board/cell-accessible-name";
import { LightUpBulb } from "@/games/light-up/ui/board/LightUpBoard/LightUpCell/LightUpBulb";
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
  bare?: boolean;
  /** 完成演出で、このマスの電球がともる段。電球の無いマスでは `null`。 */
  bulbClearStep: number | null;
  /** 完成演出で、このマスの床が明るくなる段。照らされていない床と柱では `null`。 */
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

/**
 * 押せるマスの見た目。押したとき・マウスを重ねたとき・フォーカスしたときに床へ色を重ねる。
 * 黒いマス（`aria-disabled`）と押せない盤面（`disabled`）では重ねない。
 */
const cellButtonClassName =
  "touch-manipulation select-none outline-none focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-(--gallery-bulb) disabled:cursor-default aria-disabled:cursor-default";

const pressLayerClassName =
  "pointer-events-none absolute inset-0 opacity-0 group-focus-visible:opacity-100 group-enabled:group-not-aria-disabled:group-hover:opacity-60 group-enabled:group-not-aria-disabled:group-active:opacity-100";

/**
 * 照らされた床の明るさ。床の暗い地の上に重ねる層にし、電球を置いた瞬間に光が伸びる動き（`light-beam.ts`）で広げられるようにする。
 * 照らされているかは状態なので、層の出し入れは待たずに切り替える。
 */
const litLayerClassName =
  "pointer-events-none absolute inset-0 bg-(--gallery-lit-floor)";

export function LightUpCell({
  row,
  column,
  cellIndex,
  view,
  bare = false,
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
        !bare &&
          (black ? "bg-(--gallery-pillar)" : "bg-(--gallery-dark-floor)"),
        // 完成演出で電球の光がマスの外へ広がるので、演出の間は電球のマスを隣のマスより前に描く。
        view.placement === "bulb" && "in-data-clearing:z-10",
      )}
    >
      {!bare && view.lit && (
        <span
          aria-hidden="true"
          data-lit-layer=""
          data-clear-floor-step={floorClearStep ?? undefined}
          className={litLayerClassName}
        />
      )}
      <span
        aria-hidden="true"
        className={cn(
          pressLayerClassName,
          view.lit ? "bg-(--gallery-press-lit)" : "bg-(--gallery-press)",
        )}
      />
      {!bare && clue !== null && (
        <span
          aria-hidden="true"
          className={cn(
            "relative font-bold font-sans text-(--gallery-pillar-ink) text-[calc(var(--light-up-cell-size)*0.56)] leading-none",
            clueStateTimingClassName,
          )}
        >
          {clue}
        </span>
      )}
      {!bare && view.placement === "bulb" && (
        <span
          data-bulb=""
          data-clear-bulb-step={bulbClearStep ?? undefined}
          className="relative size-[78%] will-change-transform"
        >
          <span
            aria-hidden="true"
            className="absolute -inset-[18%] rounded-full bg-[radial-gradient(circle,var(--gallery-bulb-glow)_0%,transparent_70%)]"
          />
          <span className="absolute inset-0">
            <LightUpBulb tone="lit" />
          </span>
          <span
            className={cn("absolute inset-0", violationMarkTimingClassName)}
          >
            <LightUpBulb tone="violation" />
          </span>
        </span>
      )}
      {!bare && view.placement === "mark" && (
        <span
          aria-hidden="true"
          className={cn(
            "relative size-[20%] rounded-full",
            view.lit ? "bg-(--gallery-mark-lit)" : "bg-(--gallery-mark-dark)",
          )}
        />
      )}
      {overlay}
    </button>
  );
}

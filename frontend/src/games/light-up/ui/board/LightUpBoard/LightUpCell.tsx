import { useCallback } from "react";

import type { TapHandlers } from "@/components/touch-tap";
import type { LightUpCellView } from "@/games/light-up/session/session";
import { getLightUpCellAccessibleName } from "@/games/light-up/ui/board/cell-accessible-name";
import { LightUpBulb } from "@/games/light-up/ui/board/LightUpBulb";
import { useLightUpCellSecondaryClick } from "@/games/light-up/ui/board/use-cell-secondary-click";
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
  /** 完成演出で、電球がともる順番。電球の無いマスでは `null`。 */
  clearStep: number | null;
  disabled: boolean;
  focusable: boolean;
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
  "pointer-events-none absolute inset-0 bg-(--gallery-press) opacity-0 group-focus-visible:opacity-100 group-enabled:group-not-aria-disabled:group-hover:opacity-60 group-enabled:group-not-aria-disabled:group-active:opacity-100";

function getSurfaceClassName(view: LightUpCellView): string {
  if (view.square.kind === "black") {
    return "bg-(--gallery-pillar)";
  }
  return view.lit ? "bg-(--gallery-lit-floor)" : "bg-(--gallery-dark-floor)";
}

export function LightUpCell({
  row,
  column,
  cellIndex,
  view,
  clearStep,
  disabled,
  focusable,
  tapHandlers,
  onElementChange,
  onCycleBackward,
  onFocus,
}: LightUpCellProps) {
  const { handlePointerDown, handleContextMenu } =
    useLightUpCellSecondaryClick();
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
        getSurfaceClassName(view),
      )}
    >
      <span aria-hidden="true" className={pressLayerClassName} />
      {clue !== null && (
        <span
          aria-hidden="true"
          className={cn(
            "font-bold font-sans text-(--gallery-pillar-ink) text-[calc(var(--light-up-cell-size)*0.56)] leading-none",
            clueStateTimingClassName,
          )}
        >
          {clue}
        </span>
      )}
      {view.placement === "bulb" && (
        <span
          data-clear-bulb-step={clearStep ?? undefined}
          className="relative size-[78%] will-change-transform"
        >
          <span
            aria-hidden="true"
            className="absolute -inset-[18%] rounded-full bg-[radial-gradient(circle,var(--gallery-bulb-glow)_0%,transparent_70%)]"
          />
          <LightUpBulb tone="lit" className="absolute inset-0 size-full" />
          <LightUpBulb
            tone="violation"
            className={cn(
              "absolute inset-0 size-full",
              violationMarkTimingClassName,
            )}
          />
        </span>
      )}
      {view.placement === "mark" && (
        <span
          aria-hidden="true"
          className={cn(
            "relative size-[18%] rounded-full",
            view.lit ? "bg-(--gallery-mark-lit)" : "bg-(--gallery-mark-dark)",
          )}
        />
      )}
    </button>
  );
}

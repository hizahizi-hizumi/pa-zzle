import type { CSSProperties, ReactNode } from "react";
import { useTouchTap } from "@/components/touch-tap";
import type { SkyscrapersLotView } from "@/games/skyscrapers/session/city-view";
import type { SkyscrapersInputMode } from "@/games/skyscrapers/session/session";
import { BuildingBlock } from "@/games/skyscrapers/ui/board/BuildingBlock";
import { LOT_UNITS } from "@/games/skyscrapers/ui/board/building-geometry";
import { LotMemo } from "@/games/skyscrapers/ui/board/LotMemo";
import { cityColorStyle } from "@/games/skyscrapers/ui/city-colors";
import { cn } from "@/lib/utils";

type SkyscrapersHeightPadProps = {
  size: number;
  selectedLot: SkyscrapersLotView | null;
  inputMode: SkyscrapersInputMode;
  disabled: boolean;
  besideBoardOnWideScreen?: boolean;
  renderHeightOverlay?: (height: number) => ReactNode;
  onInputHeight: (height: number) => void;
};

function isEntered(
  lot: SkyscrapersLotView | null,
  inputMode: SkyscrapersInputMode,
  height: number,
): boolean {
  if (lot === null) {
    return false;
  }
  return inputMode === "memo"
    ? lot.memo.includes(height)
    : lot.height === height;
}

export function SkyscrapersHeightPad({
  size,
  selectedLot,
  inputMode,
  disabled,
  besideBoardOnWideScreen = false,
  renderHeightOverlay,
  onInputHeight,
}: SkyscrapersHeightPadProps) {
  const { getTapHandlers } = useTouchTap();
  const heights = Array.from({ length: size }, (_, index) => index + 1);

  return (
    <div
      role="group"
      aria-label="高さ"
      className={cn(
        "grid touch-manipulation select-none justify-center gap-1 font-sans [-webkit-touch-callout:none] [grid-template-columns:repeat(var(--pad-columns),minmax(0,4rem))]",
        besideBoardOnWideScreen &&
          "lg:landscape:[grid-template-columns:repeat(2,5rem)]",
      )}
      style={{ ...cityColorStyle, "--pad-columns": size } as CSSProperties}
    >
      {heights.map((height) => {
        const entered = isEntered(selectedLot, inputMode, height);
        return (
          <button
            key={height}
            type="button"
            aria-label={`高さ${height}`}
            aria-pressed={entered}
            disabled={disabled}
            className={cn(
              "group relative flex h-14 items-center justify-center bg-(--city-lot) shadow-[inset_0_-3px_0_var(--city-plate-edge-shade)] active:bg-(--city-lot-on-selected-line) outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-45",
              besideBoardOnWideScreen && "lg:landscape:h-20",
            )}
            {...getTapHandlers(() => onInputHeight(height))}
          >
            <svg
              aria-hidden="true"
              viewBox={`0 0 ${LOT_UNITS} ${LOT_UNITS}`}
              className="h-full max-w-full transition-transform duration-(--duration-fast) motion-safe:group-active:-translate-y-1"
            >
              {inputMode === "memo" ? (
                <LotMemo size={size} memo={[height]} />
              ) : (
                <BuildingBlock size={size} height={height} />
              )}
            </svg>
            {entered && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 bottom-[3px] border-[3px] border-(--city-selection)"
              />
            )}
            {renderHeightOverlay?.(height)}
          </button>
        );
      })}
    </div>
  );
}

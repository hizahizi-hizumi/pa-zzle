import type { ReactNode } from "react";
import { PlayKey } from "@/components/PlayKey";
import { PlayKeyPad } from "@/components/PlayKeyPad";
import type { SkyscrapersLotView } from "@/games/skyscrapers/session/city-view";
import type { SkyscrapersInputMode } from "@/games/skyscrapers/session/session";
import { BuildingBlock } from "@/games/skyscrapers/ui/board/BuildingBlock";
import { LOT_UNITS } from "@/games/skyscrapers/ui/board/building-geometry";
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
  const heights = Array.from({ length: size }, (_, index) => index + 1);

  return (
    <div
      className={cn(
        "touch-manipulation select-none [-webkit-touch-callout:none]",
        disabled && "[&_button>svg]:opacity-50",
        besideBoardOnWideScreen && "lg:landscape:[&>fieldset]:grid-cols-2",
      )}
      style={cityColorStyle}
    >
      <PlayKeyPad legend="高さ" columns={size}>
        {heights.map((height) => (
          <PlayKey
            key={height}
            accessibleName={`高さ${height}`}
            state={
              isEntered(selectedLot, inputMode, height) ? "picked" : undefined
            }
            disabled={disabled}
            className={cn(
              "h-14.5",
              // 2列に並べて1つ余る最後のキーは、板に空いた所を残さないよう、2列分に広げる。
              besideBoardOnWideScreen && [
                "lg:landscape:h-20",
                height === size && size % 2 === 1 && "lg:landscape:col-span-2",
              ],
            )}
            onClick={() => onInputHeight(height)}
            overlay={renderHeightOverlay?.(height)}
          >
            {inputMode === "memo" ? (
              <span className="font-medium text-xl">{height}</span>
            ) : (
              <svg
                aria-hidden="true"
                viewBox={`0 0 ${LOT_UNITS} ${LOT_UNITS}`}
                preserveAspectRatio="xMidYMax meet"
                className="absolute inset-0 size-full transition-transform duration-(--duration-fast) motion-safe:group-active/play-key:-translate-y-1"
              >
                <BuildingBlock size={size} height={height} />
              </svg>
            )}
          </PlayKey>
        ))}
      </PlayKeyPad>
    </div>
  );
}

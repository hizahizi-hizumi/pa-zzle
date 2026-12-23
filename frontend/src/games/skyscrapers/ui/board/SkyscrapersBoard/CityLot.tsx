import type { ReactNode } from "react";
import type { TapHandlers } from "@/components/touch-tap";
import type { SkyscrapersLotView } from "@/games/skyscrapers/session/city-view";
import { getSkyscrapersLotAccessibleName } from "@/games/skyscrapers/ui/board/accessible-names";
import { LotMemo } from "@/games/skyscrapers/ui/board/LotMemo";
import { SkyscraperModel } from "@/games/skyscrapers/ui/board/SkyscraperModel";
import { cn } from "@/lib/utils";

type CityLotProps = {
  size: number;
  cellIndex: number;
  lot: SkyscrapersLotView;
  selected: boolean;
  /** 選んだマスと同じ行か列にある。 */
  aligned: boolean;
  completed: boolean;
  focusable: boolean;
  overlay?: ReactNode;
  tapHandlers: TapHandlers;
};

function getLotClassName(completed: boolean, aligned: boolean): string {
  if (completed) {
    return "bg-(--city-evening-lot)";
  }
  return aligned ? "bg-(--city-lot-aligned)" : "bg-(--city-lot)";
}

function getLight(lot: SkyscrapersLotView, completed: boolean) {
  if (completed) {
    return "evening";
  }
  return lot.seen ? "seen" : null;
}

export function CityLot({
  size,
  cellIndex,
  lot,
  selected,
  aligned,
  completed,
  focusable,
  overlay,
  tapHandlers,
}: CityLotProps) {
  const row = Math.floor(cellIndex / size);
  const column = cellIndex % size;
  return (
    <button
      type="button"
      data-cell-index={cellIndex}
      aria-label={getSkyscrapersLotAccessibleName(row, column, lot)}
      aria-pressed={selected}
      tabIndex={focusable ? 0 : -1}
      className="group relative p-[3%] outline-none"
      {...tapHandlers}
    >
      <span
        data-clear-part="lot"
        className={cn(
          "relative block size-full",
          getLotClassName(completed, aligned),
        )}
      >
        {lot.height !== null && (
          <span
            data-lot-building={cellIndex}
            className="absolute inset-0 origin-bottom"
          >
            <SkyscraperModel
              size={size}
              height={lot.height}
              light={getLight(lot, completed)}
              duplicated={lot.duplicated}
            />
          </span>
        )}
        {lot.memo.length > 0 && <LotMemo size={size} memo={lot.memo} />}
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 border-[3px] border-(--city-selection)",
            selected ? "block" : "hidden",
          )}
        />
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 hidden outline-2 outline-ring",
            !selected && "group-focus-visible:block",
          )}
        />
        {overlay}
      </span>
    </button>
  );
}

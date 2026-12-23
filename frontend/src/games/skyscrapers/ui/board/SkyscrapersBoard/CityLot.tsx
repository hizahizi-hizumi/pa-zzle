import type { ReactNode } from "react";
import type { TapHandlers } from "@/components/touch-tap";
import type { SkyscrapersLotView } from "@/games/skyscrapers/session/city-view";
import { getSkyscrapersLotAccessibleName } from "@/games/skyscrapers/ui/board/accessible-names";
import { LotFace } from "@/games/skyscrapers/ui/board/LotFace";
import { cn } from "@/lib/utils";

type CityLotProps = {
  size: number;
  cellIndex: number;
  row: number;
  column: number;
  lot: SkyscrapersLotView;
  selected: boolean;
  onSelectedLine: boolean;
  completed: boolean;
  focusable: boolean;
  overlay?: ReactNode;
  tapHandlers: TapHandlers;
};

export function CityLot({
  size,
  cellIndex,
  row,
  column,
  lot,
  selected,
  onSelectedLine,
  completed,
  focusable,
  overlay,
  tapHandlers,
}: CityLotProps) {
  return (
    <button
      type="button"
      data-cell-index={cellIndex}
      aria-label={getSkyscrapersLotAccessibleName(row, column, lot)}
      aria-pressed={selected}
      tabIndex={focusable ? 0 : -1}
      className="group outline-none"
      {...tapHandlers}
    >
      <LotFace
        size={size}
        lot={lot}
        onSelectedLine={onSelectedLine}
        completed={completed}
      >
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
      </LotFace>
    </button>
  );
}

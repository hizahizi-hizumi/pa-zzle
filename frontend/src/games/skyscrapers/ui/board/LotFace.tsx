import type { ReactNode } from "react";
import type { SkyscrapersLotView } from "@/games/skyscrapers/session/city-view";
import { LotMemo } from "@/games/skyscrapers/ui/board/LotMemo";
import { SkyscraperModel } from "@/games/skyscrapers/ui/board/SkyscraperModel";
import { cn } from "@/lib/utils";

type LotFaceProps = {
  size: number;
  lot: SkyscrapersLotView;
  onSelectedLine?: boolean;
  completed?: boolean;
  children?: ReactNode;
};

function getLotClassName(completed: boolean, onSelectedLine: boolean): string {
  if (completed) {
    return "bg-(--city-evening-lot)";
  }
  return onSelectedLine ? "bg-(--city-lot-aligned)" : "bg-(--city-lot)";
}

function getLight(lot: SkyscrapersLotView, completed: boolean) {
  if (completed) {
    return "evening";
  }
  return lot.visibleFromViewpoint ? "seen" : null;
}

/** 周りの街路の幅も含めた1マス。 */
export function LotFace({
  size,
  lot,
  onSelectedLine = false,
  completed = false,
  children,
}: LotFaceProps) {
  return (
    <span className="block size-full p-[3%]">
      <span
        data-clear-part="lot"
        className={cn(
          "relative block size-full",
          getLotClassName(completed, onSelectedLine),
        )}
      >
        {lot.height !== null && (
          <span data-lot-building className="absolute inset-0 origin-bottom">
            <SkyscraperModel
              size={size}
              height={lot.height}
              light={getLight(lot, completed)}
              duplicated={lot.duplicated}
            />
          </span>
        )}
        {lot.memo.length > 0 && <LotMemo size={size} memo={lot.memo} />}
        {children}
      </span>
    </span>
  );
}

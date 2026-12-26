import { DeadlockNotice } from "@/games/water-sort/ui/DeadlockNotice";
import { BottleSizeScope } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/BottleSizeScope";
import { deadlockFigure } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/HowToPlayFigure";

function ignoreNoticePress() {}

export function DeadlockFigure() {
  return (
    <div
      role="img"
      aria-label="手詰まりの盤面と知らせ"
      className="flex flex-col items-center gap-2"
    >
      <BottleSizeScope size="example">
        <HowToPlayFigure frame={deadlockFigure} />
      </BottleSizeScope>
      <span aria-hidden="true" inert className="flex w-72 max-w-full py-2">
        <DeadlockNotice
          canUndo
          onUndo={ignoreNoticePress}
          onRestart={ignoreNoticePress}
        />
      </span>
    </div>
  );
}

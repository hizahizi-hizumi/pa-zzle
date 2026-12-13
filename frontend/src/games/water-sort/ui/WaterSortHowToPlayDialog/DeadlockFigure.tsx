import { DeadlockNotice } from "@/games/water-sort/ui/DeadlockNotice";
import { labSceneColorClassName } from "@/games/water-sort/ui/lab-scene-colors";
import { BottleSizeScope } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/BottleSizeScope";
import { deadlockFigure } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/HowToPlayFigure";
import { cn } from "@/lib/utils";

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
      {/* 知らせのボタンの面は例の面と同じ色で見えなくなるので、プレイ画面と同じ壁の色の上に置く。 */}
      { }
      <span
        aria-hidden="true"
        inert
        className={cn(
          "flex rounded-md bg-(--lab-wall)",
          labSceneColorClassName,
        )}
      >
        <DeadlockNotice
          canUndo
          onUndo={ignoreNoticePress}
          onRestart={ignoreNoticePress}
        />
      </span>
    </div>
  );
}

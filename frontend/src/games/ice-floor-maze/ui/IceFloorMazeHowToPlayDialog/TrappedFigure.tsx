import { PlayGroundOverlay } from "@/components/PlayGroundOverlay";
import { trappedFigure } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/figure-boards";
import { iceFloorMazeFigureCellClassNames } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/figure-size";
import { HowToPlayFigure } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/HowToPlayFigure";
import {
  IceFloorMazeTrappedNotice,
  TRAPPED_NOTICE_LABEL,
} from "@/games/ice-floor-maze/ui/IceFloorMazeTrappedNotice";
import { cn } from "@/lib/utils";

function ignoreNoticePress() {}

export function TrappedFigure() {
  return (
    <div
      role="img"
      aria-label={`${TRAPPED_NOTICE_LABEL}盤面と知らせ`}
      className={cn(
        "relative isolate mx-auto flex w-fit flex-col items-center bg-play-ground p-4",
        iceFloorMazeFigureCellClassNames.example,
      )}
    >
      <PlayGroundOverlay />
      <HowToPlayFigure
        board={trappedFigure.board}
        state={trappedFigure.state}
        goal={trappedFigure.goal}
        trail={trappedFigure.trail}
      />
      {}
      <span aria-hidden="true" inert>
        <IceFloorMazeTrappedNotice
          canUndo
          onUndo={ignoreNoticePress}
          onRestart={ignoreNoticePress}
        />
      </span>
    </div>
  );
}

import { trappedFigure } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/figure-boards";
import { iceFloorMazeFigureCellClassNames } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/figure-size";
import { HowToPlayFigure } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/HowToPlayFigure";
import {
  IceFloorMazeTrappedNotice,
  TRAPPED_NOTICE_LABEL,
} from "@/games/ice-floor-maze/ui/IceFloorMazeTrappedNotice";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";
import { cn } from "@/lib/utils";

function ignoreNoticePress() {}

export function TrappedFigure() {
  return (
    <div
      role="img"
      aria-label={`${TRAPPED_NOTICE_LABEL}盤面と知らせ`}
      className={cn(
        "flex flex-col items-center gap-2",
        iceFloorMazeFigureCellClassNames.example,
      )}
    >
      <HowToPlayFigure
        board={trappedFigure.board}
        state={trappedFigure.state}
        goal={trappedFigure.goal}
        trail={trappedFigure.trail}
      />
      { }
      <span
        aria-hidden="true"
        inert
        className="flex rounded-md"
        style={{ backgroundColor: iceFloorMazeTone.snowfield }}
      >
        <IceFloorMazeTrappedNotice
          canUndo
          onUndo={ignoreNoticePress}
          onRestart={ignoreNoticePress}
        />
      </span>
    </div>
  );
}

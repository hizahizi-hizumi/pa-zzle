import { HowToPlayExample } from "@/components/HowToPlayExample";
import { Make24Board } from "@/games/make-24/ui/board/Make24Board";
import { Make24UndoPad } from "@/games/make-24/ui/board/Make24UndoPad";
import { stuckFigureCards } from "@/games/make-24/ui/Make24HowToPlayDialog/example-definitions";
import { exampleBoardClassName } from "@/games/make-24/ui/Make24HowToPlayDialog/figure-size";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";
import { cn } from "@/lib/utils";

function ignoreFigurePress() {}

export function StuckFigure() {
  return (
    <HowToPlayExample
      figure={
        <div
          role="img"
          aria-label={`36だけが残り「${PLAY_OPERATION_LABELS.undo}」が光っている盤面`}
          inert
          className={cn(
            "flex flex-col items-center gap-5 pb-2",
            exampleBoardClassName,
          )}
        >
          <Make24Board
            cards={stuckFigureCards}
            selection={null}
            operation={null}
            completed={false}
            interactionDisabled
            onPressCard={ignoreFigurePress}
            onPressOperator={ignoreFigurePress}
          />
          <Make24UndoPad
            canUndo
            onlyWayForward
            operation={null}
            onUndo={ignoreFigurePress}
          />
        </div>
      }
    />
  );
}

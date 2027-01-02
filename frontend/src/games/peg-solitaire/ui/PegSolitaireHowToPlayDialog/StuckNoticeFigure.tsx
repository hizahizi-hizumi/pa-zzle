import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { stuckFigure } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/peg-solitaire/ui/PegSolitaireHowToPlayDialog/HowToPlayFigure";
import { PegSolitaireUndoBar } from "@/games/peg-solitaire/ui/PegSolitaireUndoBar";

function ignoreFigurePress() {}

export function StuckNoticeFigure() {
  return (
    <div inert>
      <HowToPlayExamplePanel resettable={false}>
        <div className="flex w-full max-w-md flex-col items-center gap-4">
          <HowToPlayFigure figure={stuckFigure} size="example" />
          <div className="self-stretch">
            <PegSolitaireUndoBar
              stuckNoticeShown
              canUndo
              onUndo={ignoreFigurePress}
            />
          </div>
        </div>
      </HowToPlayExamplePanel>
    </div>
  );
}

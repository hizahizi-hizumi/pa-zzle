import { UndoButton } from "@/components/UndoButton";
import { SolitaireStuckNotice } from "@/games/solitaire/ui/SolitaireStuckNotice";
import { SolitaireUndoBar } from "@/games/solitaire/ui/SolitaireUndoBar";
import { solitaireToneClassNames } from "@/games/solitaire/ui/solitaire-tone";
import { cn } from "@/lib/utils";

function ignoreFigurePress() {}

export function StuckNoticeFigure() {
  return (
    <div role="img" aria-label="盤面の下に出る知らせ">
      <div
        aria-hidden="true"
        inert
        className={cn("rounded-md px-2 py-1", solitaireToneClassNames.ground)}
      >
        <SolitaireUndoBar notice={<SolitaireStuckNotice />}>
          <UndoButton disabled={false} onUndo={ignoreFigurePress} />
        </SolitaireUndoBar>
      </div>
    </div>
  );
}

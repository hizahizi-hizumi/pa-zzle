import { PlayGroundOverlay } from "@/components/PlayGroundOverlay";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { UndoButton } from "@/components/UndoButton";
import { SolitaireStuckNotice } from "@/games/solitaire/ui/SolitaireStuckNotice";
import { SolitaireUndoBar } from "@/games/solitaire/ui/SolitaireUndoBar";
import { solitaireGroundDesign } from "@/games/solitaire/ui/solitaire-ground-design";

function ignoreFigurePress() {}

export function StuckNoticeFigure() {
  return (
    <div role="img" aria-label="盤面の下に出る知らせ">
      <div
        aria-hidden="true"
        inert
        {...getPlaySceneAttributes(solitaireGroundDesign)}
        className="relative isolate bg-play-ground px-2 py-1"
      >
        <PlayGroundOverlay />
        <SolitaireUndoBar notice={<SolitaireStuckNotice />}>
          <UndoButton disabled={false} onUndo={ignoreFigurePress} />
        </SolitaireUndoBar>
      </div>
    </div>
  );
}

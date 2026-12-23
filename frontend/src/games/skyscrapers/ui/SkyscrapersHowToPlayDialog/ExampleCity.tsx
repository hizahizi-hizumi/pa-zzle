import type { ReactNode } from "react";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import type { SkyscrapersViewpoint } from "@/games/skyscrapers/puzzle/board";
import { createSkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import type { SkyscrapersSession } from "@/games/skyscrapers/session/session";
import {
  SkyscrapersBoard,
  type SkyscrapersShownRange,
} from "@/games/skyscrapers/ui/board/SkyscrapersBoard";
import { cityColorStyle } from "@/games/skyscrapers/ui/city-colors";

type ExampleCityProps = {
  session: SkyscrapersSession;
  shownRange: SkyscrapersShownRange;
  width: string;
  operation?: SkyscrapersOperation | null;
  renderLotOverlay?: (cellIndex: number) => ReactNode;
  renderClueOverlay?: (viewpoint: SkyscrapersViewpoint) => ReactNode;
  onSelectCell?: (cellIndex: number) => void;
  onViewFrom?: (viewpoint: SkyscrapersViewpoint) => void;
};

function ignorePress(): void {}

/** 札は台の外の地に置かれるので、プレイ画面と同じマットの上に見せる。 */
export function ExampleCity({
  session,
  shownRange,
  width,
  operation,
  renderLotOverlay,
  renderClueOverlay,
  onSelectCell,
  onViewFrom,
}: ExampleCityProps) {
  const { problem, puzzleState, viewpoint, selectedCellIndex } = session;
  const { rowCount, columnCount } = shownRange;
  return (
    <div
      className="max-w-full bg-(--city-mat) p-2"
      style={{ ...cityColorStyle, width }}
    >
      <div style={{ aspectRatio: `${columnCount} / ${rowCount}` }}>
        <SkyscrapersBoard
          city={createSkyscrapersCityView(
            problem.board,
            puzzleState,
            viewpoint,
          )}
          selectedCellIndex={selectedCellIndex}
          operation={operation}
          interactionDisabled={onSelectCell === undefined}
          shownRange={shownRange}
          renderLotOverlay={renderLotOverlay}
          renderClueOverlay={renderClueOverlay}
          onSelectCell={onSelectCell ?? ignorePress}
          onViewFrom={onViewFrom ?? ignorePress}
        />
      </div>
    </div>
  );
}

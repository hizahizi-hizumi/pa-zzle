import type { ReactNode } from "react";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { SkyscrapersOperation } from "@/games/skyscrapers/play/use-skyscrapers-play";
import type { SkyscrapersViewpoint } from "@/games/skyscrapers/puzzle/board";
import { createSkyscrapersCityView } from "@/games/skyscrapers/session/city-view";
import type { SkyscrapersSession } from "@/games/skyscrapers/session/session";
import {
  SKYSCRAPERS_CLUE_BAND_PX,
  SkyscrapersBoard,
  type SkyscrapersShownRange,
} from "@/games/skyscrapers/ui/board/SkyscrapersBoard";
import { skyscrapersGroundDesign } from "@/games/skyscrapers/ui/skyscrapers-ground-design";

/** ゴールの盤面のマスと同じ物に見える大きさ。どの例でも変えない。 */
export const SKYSCRAPERS_EXAMPLE_CELL = "clamp(52px, 12cqw, 72px)";
/** 街のまわりに見せる地の、左右の余白。 */
export const SKYSCRAPERS_EXAMPLE_GROUND_PADDING = "1rem";

type ExampleCityProps = {
  session: SkyscrapersSession;
  shownRange: SkyscrapersShownRange;
  /** 街を置く地の幅。渡さなければ、マスの大きさから決める。 */
  groundWidth?: string;
  operation?: SkyscrapersOperation | null;
  renderLotOverlay?: (cellIndex: number) => ReactNode;
  renderClueOverlay?: (viewpoint: SkyscrapersViewpoint) => ReactNode;
  onSelectCell?: (cellIndex: number) => void;
  onViewFrom?: (viewpoint: SkyscrapersViewpoint) => void;
};

const scene = getPlaySceneAttributes(skyscrapersGroundDesign);

function ignorePress(): void {}

/** 札は街の外に置かれるので、プレイ画面と同じ地の上に見せる。 */
export function ExampleCity({
  session,
  shownRange,
  groundWidth,
  operation,
  renderLotOverlay,
  renderClueOverlay,
  onSelectCell,
  onViewFrom,
}: ExampleCityProps) {
  const { problem, puzzleState, viewpoint, selectedCellIndex } = session;
  const { rowCount, columnCount } = shownRange;
  const hasClue = problem.board.clues.left.some((clue) => clue !== null);
  const boardWidth = `${columnCount} * ${SKYSCRAPERS_EXAMPLE_CELL}${hasClue ? ` + ${SKYSCRAPERS_CLUE_BAND_PX * 2}px` : ""}`;
  return (
    <div
      {...scene}
      className="flex max-w-full justify-center bg-play-ground p-2"
      style={{
        ...scene.style,
        width:
          groundWidth ??
          `calc(${boardWidth} + ${SKYSCRAPERS_EXAMPLE_GROUND_PADDING})`,
      }}
    >
      <div
        className="max-w-full"
        style={{
          width: `calc(${boardWidth})`,
          height: `calc(${rowCount} * ${SKYSCRAPERS_EXAMPLE_CELL})`,
        }}
      >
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

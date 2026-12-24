import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleMark } from "@/games/fleet-puzzle/puzzle/board";
import {
  createFleetPuzzleBoardView,
  type FleetPuzzleBoardView,
} from "@/games/fleet-puzzle/puzzle/board-view";
import {
  parseFleetPuzzleFigure,
  singleCellBoard,
  singleCellIndex,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";

/** まわりのマスに囲まれた1マスを切り出す。1マスだけの盤面では、置いた船が1マスの船の形に決まってしまうため。 */
export function createSingleCellView(
  mark: FleetPuzzleMark,
): FleetPuzzleBoardView {
  const { board, marks } = parseFleetPuzzleFigure(singleCellBoard);
  const view = createFleetPuzzleBoardView(
    board,
    marks.with(singleCellIndex, mark),
  );
  return {
    size: 1,
    cells: view.cells.slice(singleCellIndex, singleCellIndex + 1),
    lines: [],
    fleet: [],
    touchingPairs: [],
    overlongRuns: [],
  };
}

export function toSingleCellOperation(
  operation: FleetPuzzleOperation | null,
): FleetPuzzleOperation | null {
  return operation !== null && "cellIndices" in operation
    ? { ...operation, cellIndices: [0] }
    : operation;
}

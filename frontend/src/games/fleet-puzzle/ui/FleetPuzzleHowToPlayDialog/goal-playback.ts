import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";
import {
  goalBoard,
  parseFleetPuzzleFigure,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";

export const goalFigure = parseFleetPuzzleFigure(goalBoard);

/** 見えている船の端から順に、1隻ずつ見つける。 */
export const goalShipCells: readonly number[] = [7, 12, 21, 22, 4, 10, 14];

export function createGoalMarks(placedCount: number): FleetPuzzleMarks {
  const placed = new Set(goalShipCells.slice(0, placedCount));
  return goalFigure.marks.map((mark, cellIndex) =>
    placed.has(cellIndex) ? "ship" : mark,
  );
}

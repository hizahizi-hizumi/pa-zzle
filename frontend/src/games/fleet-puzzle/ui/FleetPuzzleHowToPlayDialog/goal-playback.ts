import type { FleetPuzzleMarks } from "@/games/fleet-puzzle/puzzle/board";
import {
  goalBoard,
  parseFleetPuzzleFigure,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";

export const goalFigure = parseFleetPuzzleFigure(goalBoard);

/** 始まりの盤面で見えていない船のマス。 */
export const goalHiddenShipCells: readonly number[] = [
  4, 7, 10, 12, 14, 21, 22,
];

export const goalMarks: FleetPuzzleMarks = goalFigure.marks.map(
  (mark, cellIndex) =>
    goalHiddenShipCells.includes(cellIndex) ? "ship" : mark,
);

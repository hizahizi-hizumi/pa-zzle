import {
  type FleetPuzzleMark,
  parseFleetPuzzleBoard,
} from "@/games/fleet-puzzle/puzzle/board";
import {
  createFleetPuzzleBoardView,
  type FleetPuzzleBoardView,
} from "@/games/fleet-puzzle/puzzle/board-view";

const markByNotation: Readonly<Record<string, FleetPuzzleMark>> = {
  "#": "ship",
  "~": "water",
};

/** `boardNotation` は `parseFleetPuzzleBoard` の記法、`rows` は `#` 船・`~` 海・`.` 空白を並べた盤面。 */
function createFigure(
  boardNotation: string,
  rows: readonly string[],
): FleetPuzzleBoardView {
  return createFleetPuzzleBoardView(
    parseFleetPuzzleBoard(boardNotation),
    Array.from(rows.join(""), (notation) => markByNotation[notation] ?? null),
  );
}

const threeCellBoard = "3x3|21|201|111|.........";

export const goalFigure = createFigure(
  "5x5|3211|40030|21211|.M.......................",
  ["###~#", "~~~~~", "~~~~~", "#~##~", "~~~~~"],
);

export const clueFigures = {
  exact: createFigure(threeCellBoard, ["##~", "~~~", "~~#"]),
  over: createFigure("3x3|211|211|211|.........", ["##.", "...", "#~#"]),
} as const;

export const apartFigures = {
  apart: createFigure(threeCellBoard, ["##~", "~~~", "~~#"]),
  touching: createFigure("3x3|21|210|111|.........", ["##.", "..#", "..."]),
} as const;

export const shapeFigures = {
  end: createFigure("3x3|21|201|210|L........", ["#..", "...", "..."]),
  middle: createFigure("3x3|3|300|111|.M.......", [".#.", "...", "..."]),
} as const;

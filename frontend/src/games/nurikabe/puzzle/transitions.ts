import type {
  NurikabeBoard,
  NurikabeCell,
  NurikabeClueGrid,
} from "@/games/nurikabe/puzzle/board";

export type NurikabeCycleDirection = "forward" | "backward";

export type NurikabeStroke = {
  cellIndex: number;
  /** なぞって入った空白を、この状態に塗る。 */
  paint: NurikabeCell;
  /** なぞりは海も印も消さないので、押したマスの海と印は、ほかのマスへ入らずに離したときだけこの状態に変える。 */
  pendingPress: NurikabeCell | null;
};

type StrokedBoard = { board: NurikabeBoard; stroke: NurikabeStroke };

const cycleOrder = [
  "blank",
  "sea",
  "island",
] as const satisfies readonly NurikabeCell[];

export function getNextNurikabeCell(
  cell: NurikabeCell,
  direction: NurikabeCycleDirection,
): NurikabeCell {
  const step = direction === "forward" ? 1 : cycleOrder.length - 1;
  const nextPosition = (cycleOrder.indexOf(cell) + step) % cycleOrder.length;
  return cycleOrder[nextPosition] ?? "blank";
}

export function isNurikabeClueCell(
  { clues }: NurikabeClueGrid,
  cellIndex: number,
): boolean {
  return (clues[cellIndex] ?? null) !== null;
}

export function paintNurikabeCell(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  cellIndex: number,
  cell: NurikabeCell,
): NurikabeBoard {
  const currentCell = board.cells[cellIndex];
  if (
    currentCell === undefined ||
    currentCell === cell ||
    isNurikabeClueCell(clueGrid, cellIndex)
  ) {
    return board;
  }

  const cells = [...board.cells];
  cells[cellIndex] = cell;
  return { ...board, cells };
}

export function startNurikabeStroke(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  cellIndex: number,
  direction: NurikabeCycleDirection,
): StrokedBoard | null {
  const cell = board.cells[cellIndex];
  if (cell === undefined || isNurikabeClueCell(clueGrid, cellIndex)) {
    return null;
  }
  const nextCell = getNextNurikabeCell(cell, direction);
  return cell === "blank"
    ? {
        board: paintNurikabeCell(clueGrid, board, cellIndex, nextCell),
        stroke: { cellIndex, paint: nextCell, pendingPress: null },
      }
    : { board, stroke: { cellIndex, paint: cell, pendingPress: nextCell } };
}

export function extendNurikabeStroke(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  stroke: NurikabeStroke,
  cellIndex: number,
): StrokedBoard {
  return {
    board:
      board.cells[cellIndex] === "blank"
        ? paintNurikabeCell(clueGrid, board, cellIndex, stroke.paint)
        : board,
    stroke:
      stroke.pendingPress === null || cellIndex === stroke.cellIndex
        ? stroke
        : { ...stroke, pendingPress: null },
  };
}

export function endNurikabeStroke(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  { cellIndex, pendingPress }: NurikabeStroke,
): NurikabeBoard {
  return pendingPress === null
    ? board
    : paintNurikabeCell(clueGrid, board, cellIndex, pendingPress);
}

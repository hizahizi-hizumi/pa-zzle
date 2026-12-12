import type {
  NurikabeBoard,
  NurikabeCell,
  NurikabeClueGrid,
} from "@/games/nurikabe/puzzle/board";

export type NurikabeCycleDirection = "forward" | "backward";

export type NurikabeStroke = {
  from: NurikabeCell;
  to: NurikabeCell;
};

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
): { board: NurikabeBoard; stroke: NurikabeStroke } | null {
  const from = board.cells[cellIndex];
  if (from === undefined || isNurikabeClueCell(clueGrid, cellIndex)) {
    return null;
  }
  const to = getNextNurikabeCell(from, direction);
  return {
    board: paintNurikabeCell(clueGrid, board, cellIndex, to),
    stroke: { from, to },
  };
}

export function extendNurikabeStroke(
  clueGrid: NurikabeClueGrid,
  board: NurikabeBoard,
  stroke: NurikabeStroke,
  cellIndex: number,
): NurikabeBoard {
  return board.cells[cellIndex] === stroke.from
    ? paintNurikabeCell(clueGrid, board, cellIndex, stroke.to)
    : board;
}

import {
  getHitofudePuzzleCellPosition,
  getHitofudePuzzleNeighborCell,
  type HitofudePuzzleBoard,
  type HitofudePuzzleDirection,
  hitofudePuzzleDirections,
  listHitofudePuzzleOpenCells,
} from "@/games/hitofude-puzzle/puzzle/board";

export function getCellSquaresPath(
  size: number,
  cells: readonly number[],
): string {
  return cells
    .map((cell) => {
      const { row, column } = getHitofudePuzzleCellPosition(size, cell);
      return `M${column} ${row}h1v1h-1Z`;
    })
    .join("");
}

export function getHolePath(
  { size, holes }: HitofudePuzzleBoard,
  visibleColumns: number,
): string {
  return getCellSquaresPath(
    size,
    holes.filter(
      (cell) =>
        getHitofudePuzzleCellPosition(size, cell).column < visibleColumns,
    ),
  );
}

export function getGridPath(board: HitofudePuzzleBoard): string {
  const openCells = listHitofudePuzzleOpenCells(board);
  const open = new Set(openCells);
  function hasOpenNeighbor(cell: number, direction: "right" | "down"): boolean {
    const neighbor = getHitofudePuzzleNeighborCell(board.size, cell, direction);
    return neighbor !== null && open.has(neighbor);
  }
  return openCells
    .flatMap((cell) => {
      const { row, column } = getHitofudePuzzleCellPosition(board.size, cell);
      return [
        hasOpenNeighbor(cell, "right") ? `M${column + 1} ${row}v1` : "",
        hasOpenNeighbor(cell, "down") ? `M${column} ${row + 1}h1` : "",
      ];
    })
    .join("");
}

const cellSides = {
  up: (column, row) => `M${column} ${row}h1`,
  right: (column, row) => `M${column + 1} ${row}v1`,
  down: (column, row) => `M${column} ${row + 1}h1`,
  left: (column, row) => `M${column} ${row}v1`,
} as const satisfies Record<
  HitofudePuzzleDirection,
  (column: number, row: number) => string
>;

export function getOutlinePath(board: HitofudePuzzleBoard): string {
  const openCells = listHitofudePuzzleOpenCells(board);
  const open = new Set(openCells);
  return openCells
    .flatMap((cell) => {
      const { row, column } = getHitofudePuzzleCellPosition(board.size, cell);
      return hitofudePuzzleDirections
        .filter((direction) => {
          const neighbor = getHitofudePuzzleNeighborCell(
            board.size,
            cell,
            direction,
          );
          return neighbor === null || !open.has(neighbor);
        })
        .map((direction) => cellSides[direction](column, row));
    })
    .join("");
}

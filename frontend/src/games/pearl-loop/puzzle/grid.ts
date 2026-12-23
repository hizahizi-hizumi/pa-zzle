/**
 * マスは行優先の番号で表す。辺は、糸が横切るマスどうしの境目を指し、
 * 横に並ぶ2マスの間を行優先で並べた後に、縦に並ぶ2マスの間を行優先で並べた番号で表す。
 */
export type PearlLoopGrid = { columns: number; rows: number };

export type PearlLoopCellPosition = { row: number; column: number };

const directionOffsets = {
  up: { row: -1, column: 0 },
  right: { row: 0, column: 1 },
  down: { row: 1, column: 0 },
  left: { row: 0, column: -1 },
} as const satisfies Record<string, PearlLoopCellPosition>;

export type PearlLoopDirection = keyof typeof directionOffsets;

export const pearlLoopDirections = Object.keys(
  directionOffsets,
) as readonly PearlLoopDirection[];

export function countPearlLoopCells({ columns, rows }: PearlLoopGrid): number {
  return columns * rows;
}

function countHorizontalEdges({ columns, rows }: PearlLoopGrid): number {
  return rows * (columns - 1);
}

export function countPearlLoopEdges(grid: PearlLoopGrid): number {
  return countHorizontalEdges(grid) + (grid.rows - 1) * grid.columns;
}

export function getPearlLoopCellPosition(
  { columns }: PearlLoopGrid,
  cell: number,
): PearlLoopCellPosition {
  return { row: Math.floor(cell / columns), column: cell % columns };
}

export function getPearlLoopNeighborCell(
  grid: PearlLoopGrid,
  cell: number,
  direction: PearlLoopDirection,
): number | null {
  const position = getPearlLoopCellPosition(grid, cell);
  const row = position.row + directionOffsets[direction].row;
  const column = position.column + directionOffsets[direction].column;
  const inside =
    row >= 0 && row < grid.rows && column >= 0 && column < grid.columns;
  return inside ? row * grid.columns + column : null;
}

export function getPearlLoopEdgeCells(
  grid: PearlLoopGrid,
  edge: number,
): readonly [number, number] {
  const horizontalCount = countHorizontalEdges(grid);
  if (edge >= horizontalCount) {
    const upper = edge - horizontalCount;
    return [upper, upper + grid.columns];
  }
  const row = Math.floor(edge / (grid.columns - 1));
  return [edge + row, edge + row + 1];
}

export function findPearlLoopEdgeBetween(
  grid: PearlLoopGrid,
  oneCell: number,
  otherCell: number,
): number | null {
  const first = Math.min(oneCell, otherCell);
  const second = Math.max(oneCell, otherCell);
  if (getPearlLoopNeighborCell(grid, first, "right") === second) {
    return first - getPearlLoopCellPosition(grid, first).row;
  }
  return getPearlLoopNeighborCell(grid, first, "down") === second
    ? countHorizontalEdges(grid) + first
    : null;
}

export function findPearlLoopEdgeToward(
  grid: PearlLoopGrid,
  cell: number,
  direction: PearlLoopDirection,
): number | null {
  const neighbor = getPearlLoopNeighborCell(grid, cell, direction);
  return neighbor === null
    ? null
    : findPearlLoopEdgeBetween(grid, cell, neighbor);
}

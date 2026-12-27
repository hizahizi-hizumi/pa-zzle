/** `columns` と `rows` はマスの数。点は縦横ともマスより1つ多い。点とマスは、それぞれ行優先の通し番号で指す。 */
export type LoopPuzzleGrid = {
  columns: number;
  rows: number;
};

export type LoopPuzzleDirection = "up" | "right" | "down" | "left";

export type LoopPuzzleDotPosition = { row: number; column: number };

const offsetByDirection = {
  up: { row: -1, column: 0 },
  right: { row: 0, column: 1 },
  down: { row: 1, column: 0 },
  left: { row: 0, column: -1 },
} as const satisfies Record<LoopPuzzleDirection, LoopPuzzleDotPosition>;

const directions = Object.keys(offsetByDirection) as LoopPuzzleDirection[];

export function countLoopPuzzleDots({ columns, rows }: LoopPuzzleGrid): number {
  return (columns + 1) * (rows + 1);
}

function countHorizontalEdges({ columns, rows }: LoopPuzzleGrid): number {
  return columns * (rows + 1);
}

/** 辺の番号は、横の辺を上の段から左→右、続けて縦の辺を上の段から左→右に付ける。 */
export function countLoopPuzzleEdges(grid: LoopPuzzleGrid): number {
  return countHorizontalEdges(grid) + (grid.columns + 1) * grid.rows;
}

export function getLoopPuzzleDotPosition(
  { columns }: LoopPuzzleGrid,
  dot: number,
): LoopPuzzleDotPosition {
  return { row: Math.floor(dot / (columns + 1)), column: dot % (columns + 1) };
}

export function getLoopPuzzleDotAt(
  { columns, rows }: LoopPuzzleGrid,
  { row, column }: LoopPuzzleDotPosition,
): number | null {
  return row < 0 || column < 0 || row > rows || column > columns
    ? null
    : row * (columns + 1) + column;
}

export function getLoopPuzzleNeighborDot(
  grid: LoopPuzzleGrid,
  dot: number,
  direction: LoopPuzzleDirection,
): number | null {
  const { row, column } = getLoopPuzzleDotPosition(grid, dot);
  const offset = offsetByDirection[direction];
  return getLoopPuzzleDotAt(grid, {
    row: row + offset.row,
    column: column + offset.column,
  });
}

/** 左か上の点を先に返す。 */
export function getLoopPuzzleEdgeDots(
  grid: LoopPuzzleGrid,
  edge: number,
): readonly [number, number] {
  const horizontalEdgeCount = countHorizontalEdges(grid);
  if (edge < horizontalEdgeCount) {
    const from = edge + Math.floor(edge / grid.columns);
    return [from, from + 1];
  }
  const from = edge - horizontalEdgeCount;
  return [from, from + grid.columns + 1];
}

/** 隣り合わない2点には `null` を返す。 */
export function findLoopPuzzleEdgeBetween(
  grid: LoopPuzzleGrid,
  dot: number,
  otherDot: number,
): number | null {
  const from = Math.min(dot, otherDot);
  const to = Math.max(dot, otherDot);
  if (getLoopPuzzleNeighborDot(grid, from, "right") === to) {
    return from - getLoopPuzzleDotPosition(grid, from).row;
  }
  return getLoopPuzzleNeighborDot(grid, from, "down") === to
    ? countHorizontalEdges(grid) + from
    : null;
}

export function listLoopPuzzleDotEdges(
  grid: LoopPuzzleGrid,
  dot: number,
): number[] {
  return directions.flatMap(function listEdgeToward(direction) {
    const neighbor = getLoopPuzzleNeighborDot(grid, dot, direction);
    const edge =
      neighbor === null ? null : findLoopPuzzleEdgeBetween(grid, dot, neighbor);
    return edge === null ? [] : [edge];
  });
}

/** 上・右・下・左の順。 */
export function listLoopPuzzleCellEdges(
  grid: LoopPuzzleGrid,
  cell: number,
): readonly [number, number, number, number] {
  const { columns } = grid;
  const row = Math.floor(cell / columns);
  const left = countHorizontalEdges(grid) + cell + row;
  return [cell, left + 1, cell + columns, left];
}

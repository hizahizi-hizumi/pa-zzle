import {
  getHitofudePuzzleCellPosition,
  getHitofudePuzzleNeighborCell,
  type HitofudePuzzleBoard,
  type HitofudePuzzleDirection,
  hitofudePuzzleDirections,
  listHitofudePuzzleOpenCells,
} from "@/games/hitofude-puzzle/puzzle/board";

/** 盤面の一辺に対する、紙の角の丸み。 */
const PAPER_CORNER_RADIUS_RATIO = 3 / 345;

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

/** `fill-rule: evenodd` で塗る。 */
export function getPaperPath({ size, holes }: HitofudePuzzleBoard): string {
  const cutCells = new Set(holes);
  function getCornerRadius(cell: number): number {
    return cutCells.has(cell) ? 0 : size * PAPER_CORNER_RADIUS_RATIO;
  }
  const topLeft = getCornerRadius(0);
  const topRight = getCornerRadius(size - 1);
  const bottomRight = getCornerRadius(size * size - 1);
  const bottomLeft = getCornerRadius(size * (size - 1));
  const sheet = [
    `M${topLeft} 0H${size - topRight}`,
    `Q${size} 0 ${size} ${topRight}V${size - bottomRight}`,
    `Q${size} ${size} ${size - bottomRight} ${size}H${bottomLeft}`,
    `Q0 ${size} 0 ${size - bottomLeft}V${topLeft}`,
    `Q0 0 ${topLeft} 0Z`,
  ].join("");
  return sheet + getCellSquaresPath(size, holes);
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

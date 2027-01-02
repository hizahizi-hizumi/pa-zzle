import {
  DIRECTION_COUNT,
  oppositeDirections,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import {
  findPipePuzzleNeighborCell,
  type PipePuzzleBoard,
} from "@/games/pipe-puzzle/puzzle/board";
import { pipeDirections } from "@/games/pipe-puzzle/puzzle/pipe";

export type PipePuzzleBoardSize = Pick<PipePuzzleBoard, "columns" | "rows">;

export const NO_NEIGHBOR = -1;

/** 盤の大きさだけで決まる、隣り合い方の表。表の添字は `マスの番号 * DIRECTION_COUNT + 向きの番号`。 */
export type PipePuzzleReadingGrid = PipePuzzleBoardSize & {
  cellCount: number;
  cells: readonly number[];
  /** 盤の外は `NO_NEIGHBOR`。 */
  neighbors: Int16Array;
  /** マスの境目の番号。隣り合う2マスのどちらから引いても同じ番号になる。盤の外は `NO_NEIGHBOR`。 */
  borders: Int16Array;
  borderCount: number;
};

const grids = new Map<string, PipePuzzleReadingGrid>();

export function getPipePuzzleReadingGrid({
  columns,
  rows,
}: PipePuzzleBoardSize): PipePuzzleReadingGrid {
  const key = `${columns}x${rows}`;
  const known = grids.get(key);
  if (known) {
    return known;
  }
  const created = createGrid({ columns, rows });
  grids.set(key, created);
  return created;
}

function createGrid({
  columns,
  rows,
}: PipePuzzleBoardSize): PipePuzzleReadingGrid {
  const cellCount = columns * rows;
  const cells = Array.from({ length: cellCount }, (_, cell) => cell);
  const neighbors = new Int16Array(cellCount * DIRECTION_COUNT);
  const borders = new Int16Array(cellCount * DIRECTION_COUNT).fill(NO_NEIGHBOR);
  let borderCount = 0;
  for (const cell of cells) {
    pipeDirections.forEach((direction, directionIndex) => {
      const slot = cell * DIRECTION_COUNT + directionIndex;
      const neighbor =
        findPipePuzzleNeighborCell(
          { columns, rows, pipes: [] },
          cell,
          direction,
        ) ?? NO_NEIGHBOR;
      neighbors[slot] = neighbor;
      if (neighbor > cell) {
        borders[slot] = borderCount;
        borders[
          neighbor * DIRECTION_COUNT + oppositeDirections[directionIndex]!
        ] = borderCount;
        borderCount += 1;
      }
    });
  }
  return { columns, rows, cellCount, cells, neighbors, borders, borderCount };
}

import {
  getHitofudePuzzleCellPosition,
  getHitofudePuzzleNeighborCell,
  type HitofudePuzzleBoard,
  type HitofudePuzzleDirection,
  hitofudePuzzleDirections,
  listHitofudePuzzleOpenCells,
} from "@/games/hitofude-puzzle/puzzle/board";

/** 図の座標（マス幅 1、枠の左上が原点）の線分。 */
export type HitofudePuzzleOutlineEdge = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

const cellSides = {
  up: { x1: 0, y1: 0, x2: 1, y2: 0 },
  right: { x1: 1, y1: 0, x2: 1, y2: 1 },
  down: { x1: 0, y1: 1, x2: 1, y2: 1 },
  left: { x1: 0, y1: 0, x2: 0, y2: 1 },
} as const satisfies Record<HitofudePuzzleDirection, HitofudePuzzleOutlineEdge>;

export function listHitofudePuzzleOutlineEdges(
  board: HitofudePuzzleBoard,
): HitofudePuzzleOutlineEdge[] {
  const holes = new Set(board.holes);
  return listHitofudePuzzleOpenCells(board).flatMap(
    function edgesFacingNoCell(cell) {
      const { row, column } = getHitofudePuzzleCellPosition(board.size, cell);
      return hitofudePuzzleDirections
        .filter((direction) => {
          const neighbor = getHitofudePuzzleNeighborCell(
            board.size,
            cell,
            direction,
          );
          return neighbor === null || holes.has(neighbor);
        })
        .map((direction) => {
          const side = cellSides[direction];
          return {
            x1: column + side.x1,
            y1: row + side.y1,
            x2: column + side.x2,
            y2: row + side.y2,
          };
        });
    },
  );
}

export function formatHitofudePuzzleOutlinePath(
  edges: readonly HitofudePuzzleOutlineEdge[],
): string {
  return edges.map(({ x1, y1, x2, y2 }) => `M${x1} ${y1}L${x2} ${y2}`).join("");
}

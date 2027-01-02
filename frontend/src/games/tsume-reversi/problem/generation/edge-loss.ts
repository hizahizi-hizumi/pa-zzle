import {
  TSUME_REVERSI_BOARD_SIZE,
  type TsumeReversiBoard,
} from "@/games/tsume-reversi/puzzle/board";
import { hasTsumeReversiCell } from "@/games/tsume-reversi/puzzle/cell-set";

/** 辺の1マス。 */
const edgeCells = { empty: 0, black: 1, white: 2 } as const;

type EdgeCell = (typeof edgeCells)[keyof typeof edgeCells];

const EDGE_CELL_KIND_COUNT = 3;
const last = TSUME_REVERSI_BOARD_SIZE - 1;

const edges: readonly (readonly number[])[] = [
  (order: number) => order,
  (order: number) => last * TSUME_REVERSI_BOARD_SIZE + order,
  (order: number) => order * TSUME_REVERSI_BOARD_SIZE,
  (order: number) => order * TSUME_REVERSI_BOARD_SIZE + last,
].map((getCell) =>
  Array.from({ length: TSUME_REVERSI_BOARD_SIZE }, (_, order) =>
    getCell(order),
  ),
);

function encodeEdge(edge: readonly EdgeCell[]): number {
  return edge.reduce<number>(
    (code, cell) => code * EDGE_CELL_KIND_COUNT + cell,
    0,
  );
}

function placeOnEdge(
  edge: readonly EdgeCell[],
  order: number,
  side: EdgeCell,
): EdgeCell[] {
  const placed = [...edge];
  placed[order] = side;
  for (const step of [-1, 1]) {
    let end = order + step;
    while (
      edge[end] !== undefined &&
      edge[end] !== edgeCells.empty &&
      edge[end] !== side
    ) {
      end += step;
    }
    if (edge[end] !== side) continue;
    for (let between = order + step; between !== end; between += step) {
      placed[between] = side;
    }
  }
  return placed;
}

const clearableEdges = new Map<number, boolean>();

/**
 * 辺から白が無くなりうるか。どちらの側も、辺の空きのどこへでも好きな順に打てるとして調べる。実際に打てる手より多く調べるので、
 * 無くなりえないと分かった辺の白は、本当に黒にならない。
 */
function canEdgeLoseWhite(edge: readonly EdgeCell[]): boolean {
  const code = encodeEdge(edge);
  let clearable = clearableEdges.get(code);
  if (clearable === undefined) {
    clearable =
      !edge.includes(edgeCells.white) ||
      (edge[0] !== edgeCells.white &&
        edge[last] !== edgeCells.white &&
        edge.some(
          (cell, order) =>
            cell === edgeCells.empty &&
            (canEdgeLoseWhite(placeOnEdge(edge, order, edgeCells.black)) ||
              canEdgeLoseWhite(placeOnEdge(edge, order, edgeCells.white))),
        ));
    clearableEdges.set(code, clearable);
  }
  return clearable;
}

/** 辺の白は、その辺に沿ってしかはさめない。白の並びへ続く空きが無くなるなどして、もう黒にならない白のある辺があるか。 */
export function hasLostTsumeReversiEdge({
  black,
  white,
}: TsumeReversiBoard): boolean {
  return edges.some(
    (cells) =>
      !canEdgeLoseWhite(
        cells.map((cellIndex) => {
          if (hasTsumeReversiCell(black, cellIndex)) return edgeCells.black;
          return hasTsumeReversiCell(white, cellIndex)
            ? edgeCells.white
            : edgeCells.empty;
        }),
      ),
  );
}

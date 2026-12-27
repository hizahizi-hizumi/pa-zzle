import {
  createEdgeSet,
  type EdgeSet,
} from "@/games/pearl-loop/problem/generation/edge-set";
import {
  findPearlLoopEdgeBetween,
  type PearlLoopGrid,
} from "@/games/pearl-loop/puzzle/grid";

/**
 * 調査コードの糸の表記を読む。辺の番号を桁とする16進で、
 * 番号は、横が `段 × 列の数 + 列`、縦がマスの数を足した `段 × 列の数 + 列`。
 */
export function parseResearchThreads(
  grid: PearlLoopGrid,
  notation: string,
): EdgeSet {
  const bits = BigInt(`0x${notation}`);
  const cellCount = grid.columns * grid.rows;
  return createEdgeSet(
    Array.from({ length: cellCount }, (_, cell) => [
      [cell, cell + 1, cell] as const,
      [cell, cell + grid.columns, cellCount + cell] as const,
    ])
      .flat()
      .flatMap(([cell, otherCell, researchEdge]) =>
        ((bits >> BigInt(researchEdge)) & 1n) === 1n
          ? (findPearlLoopEdgeBetween(grid, cell, otherCell) ?? [])
          : [],
      ),
  );
}

import {
  CELL_EDGE_SLOTS,
  type LineConnectReadingGrid,
  NO_EDGE,
} from "@/games/line-connect/problem/generation/reading-grid";
import type { LineConnectPair } from "@/games/line-connect/puzzle/board";

/** 通る辺をたどって、それぞれの線のマスの並びを、組の1つ目の丸から順に作る。 */
export function traceDecidedLines(
  { cellEdges, cellNeighbors }: LineConnectReadingGrid,
  pairs: readonly LineConnectPair[],
  edgeStates: ArrayLike<number>,
): number[][] {
  function findNext(cell: number, previous: number): number | null {
    const first = cell * CELL_EDGE_SLOTS;
    for (let slot = first; slot < first + CELL_EDGE_SLOTS; slot += 1) {
      const edge = cellEdges[slot]!;
      const neighbor = cellNeighbors[slot]!;
      if (edge !== NO_EDGE && edgeStates[edge] === 1 && neighbor !== previous) {
        return neighbor;
      }
    }
    return null;
  }
  return pairs.map(([start]) => {
    const line = [start];
    for (
      let cell = findNext(start, start);
      cell !== null;
      cell = findNext(cell, line[line.length - 2]!)
    ) {
      line.push(cell);
    }
    return line;
  });
}

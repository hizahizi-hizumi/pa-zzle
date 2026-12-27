import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  countPearlLoopCells,
  findPearlLoopEdgeToward,
  getPearlLoopNeighborCell,
  type PearlLoopDirection,
  type PearlLoopGrid,
  pearlLoopDirections,
} from "@/games/pearl-loop/puzzle/grid";

/** 糸でつながったマスのまとまり。`closed` は、どのマスも糸が2本で、輪になっていること。 */
export type PearlLoopStrand = {
  cells: readonly number[];
  closed: boolean;
};

export function listPearlLoopThreadDirections(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
  cell: number,
): PearlLoopDirection[] {
  return pearlLoopDirections.filter(function hasThreadToward(direction) {
    const edge = findPearlLoopEdgeToward(grid, cell, direction);
    return edge !== null && edgeStates[edge] === "thread";
  });
}

export function listPearlLoopBranchingCells(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
): number[] {
  return Array.from(
    { length: countPearlLoopCells(grid) },
    (_, cell) => cell,
  ).filter(
    (cell) => listPearlLoopThreadDirections(grid, edgeStates, cell).length > 2,
  );
}

/** 輪では、始めのマスから糸をたどった順にマスを並べる。 */
function collectStrand(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
  start: number,
): PearlLoopStrand {
  const cells = new Set<number>();
  const pending = [start];
  let closed = true;
  for (let cell = pending.pop(); cell !== undefined; cell = pending.pop()) {
    if (cells.has(cell)) {
      continue;
    }
    cells.add(cell);
    const directions = listPearlLoopThreadDirections(grid, edgeStates, cell);
    closed &&= directions.length === 2;
    for (const direction of directions) {
      const neighbor = getPearlLoopNeighborCell(grid, cell, direction);
      if (neighbor !== null) {
        pending.push(neighbor);
      }
    }
  }
  return { cells: [...cells], closed };
}

export function listPearlLoopStrands(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
): PearlLoopStrand[] {
  const visited = new Set<number>();
  const strands: PearlLoopStrand[] = [];
  for (let cell = 0; cell < countPearlLoopCells(grid); cell += 1) {
    const threaded =
      listPearlLoopThreadDirections(grid, edgeStates, cell).length > 0;
    if (!threaded || visited.has(cell)) {
      continue;
    }
    const strand = collectStrand(grid, edgeStates, cell);
    for (const strandCell of strand.cells) {
      visited.add(strandCell);
    }
    strands.push(strand);
  }
  return strands;
}

/** 糸の全部が1つの輪になっているときだけ、その輪のマスをたどった順に返す。 */
export function findPearlLoopOnlyLoop(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
): readonly number[] | null {
  const [strand, ...others] = listPearlLoopStrands(grid, edgeStates);
  return strand?.closed && others.length === 0 ? strand.cells : null;
}

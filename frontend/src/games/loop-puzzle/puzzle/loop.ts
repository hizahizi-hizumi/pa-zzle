import {
  createEmptyLoopPuzzleEdgeStates,
  type LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import {
  countLoopPuzzleDots,
  findLoopPuzzleEdgeBetween,
  getLoopPuzzleEdgeDots,
  type LoopPuzzleGrid,
  listLoopPuzzleCellEdges,
} from "@/games/loop-puzzle/puzzle/grid";

const LOOP_LINES_PER_DOT = 2;

function listLinkedDots(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): number[][] {
  const linkedDots: number[][] = Array.from(
    { length: countLoopPuzzleDots(grid) },
    () => [],
  );
  edgeStates.forEach(function linkDots(state, edge) {
    if (state !== "line") {
      return;
    }
    const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
    linkedDots[from]?.push(to);
    linkedDots[to]?.push(from);
  });
  return linkedDots;
}

export function listLoopPuzzleBranchingDots(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): number[] {
  return listLinkedDots(grid, edgeStates).flatMap((linked, dot) =>
    linked.length > LOOP_LINES_PER_DOT ? [dot] : [],
  );
}

/** どの点にも線が2本あるものとして、`start` からたどって戻るまでの点を順に並べる。 */
function traceLoopDots(
  linkedDots: readonly (readonly number[])[],
  start: number,
): number[] {
  const dots = [start];
  let previous = start;
  let current = linkedDots[start]?.[0] ?? start;
  while (current !== start) {
    dots.push(current);
    const next = linkedDots[current]?.find((dot) => dot !== previous);
    previous = current;
    current = next ?? start;
  }
  return dots;
}

/** 引いた線の全部が、枝分かれも行き止まりも無い1つの輪になっているか。 */
export function isSingleLoopPuzzleLoop(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): boolean {
  const linkedDots = listLinkedDots(grid, edgeStates);
  const usedDots = linkedDots.flatMap((linked, dot) =>
    linked.length > 0 ? [dot] : [],
  );
  const [start] = usedDots;
  return (
    start !== undefined &&
    usedDots.every((dot) => linkedDots[dot]?.length === LOOP_LINES_PER_DOT) &&
    traceLoopDots(linkedDots, start).length === usedDots.length
  );
}

/** 線は1つの輪になっているものとして、輪の線を、いちばん上の左の点から右へ回る順に並べる。 */
export function listLoopPuzzleLoopEdges(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): number[] {
  const linkedDots = listLinkedDots(grid, edgeStates);
  const start = linkedDots.findIndex((linked) => linked.length > 0);
  if (start === -1) {
    return [];
  }
  const dots = traceLoopDots(linkedDots, start);
  return dots.flatMap(function findNextEdge(dot, order) {
    const edge = findLoopPuzzleEdgeBetween(grid, dot, dots[order + 1] ?? start);
    return edge === null ? [] : [edge];
  });
}

/** 線は閉じた輪だけから成るものとして、行ごとに左端から縦の線を越えた回数の偶奇で内側を決める。 */
export function listLoopPuzzleEnclosedCells(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): number[] {
  const enclosed: number[] = [];
  for (let row = 0; row < grid.rows; row += 1) {
    let inside = false;
    for (let column = 0; column < grid.columns; column += 1) {
      const cell = row * grid.columns + column;
      const [, , , left] = listLoopPuzzleCellEdges(grid, cell);
      if (edgeStates[left] === "line") {
        inside = !inside;
      }
      if (inside) {
        enclosed.push(cell);
      }
    }
  }
  return enclosed;
}

/** 囲むマスと囲まないマスの境（盤の外は囲まない）に線を引く。 */
export function createLoopPuzzleEnclosingLines(
  grid: LoopPuzzleGrid,
  enclosedCells: readonly number[],
): LoopPuzzleEdgeStates {
  const edgeStates = createEmptyLoopPuzzleEdgeStates(grid);
  for (const cell of enclosedCells) {
    for (const edge of listLoopPuzzleCellEdges(grid, cell)) {
      edgeStates[edge] = edgeStates[edge] === "line" ? null : "line";
    }
  }
  return edgeStates;
}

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

/** 引いた線の作る形。どこかで途切れるか枝分かれしていれば `open`。 */
export type LoopPuzzleLineShape = "none" | "open" | "one-loop" | "many-loops";

export function getLoopPuzzleLineShape(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): LoopPuzzleLineShape {
  const linkedDots = listLinkedDots(grid, edgeStates);
  const usedDots = linkedDots.flatMap((linked, dot) =>
    linked.length > 0 ? [dot] : [],
  );
  const [start] = usedDots;
  if (start === undefined) {
    return "none";
  }
  if (usedDots.some((dot) => linkedDots[dot]?.length !== LOOP_LINES_PER_DOT)) {
    return "open";
  }
  return traceLoopDots(linkedDots, start).length === usedDots.length
    ? "one-loop"
    : "many-loops";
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

/** 線が1つの輪になっている盤面で、輪が囲むマスを番号の順に並べる。左端から数えて、線を奇数回またぐマスが輪の中。 */
export function listLoopPuzzleEnclosedCells(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): number[] {
  let enclosed = false;
  return Array.from({ length: grid.columns * grid.rows }, (_, cell) => {
    const [, , , leftEdge] = listLoopPuzzleCellEdges(grid, cell);
    const crossesLine = edgeStates[leftEdge] === "line";
    enclosed =
      cell % grid.columns === 0 ? crossesLine : enclosed !== crossesLine;
    return enclosed ? [cell] : [];
  }).flat();
}

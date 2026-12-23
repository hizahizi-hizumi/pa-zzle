import type {
  PearlLoopEdgeState,
  PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopEdgeBetween,
  type PearlLoopGrid,
} from "@/games/pearl-loop/puzzle/grid";

function replaceEdgeState(
  edgeStates: PearlLoopEdgeStates,
  edge: number,
  getNext: (state: PearlLoopEdgeState) => PearlLoopEdgeState,
): PearlLoopEdgeStates {
  const state = edgeStates[edge];
  return state === undefined
    ? edgeStates
    : edgeStates.with(edge, getNext(state));
}

/** 空白と×を行き来し、糸のある所は空白に戻す。 */
export function tapPearlLoopEdge(
  edgeStates: PearlLoopEdgeStates,
  edge: number,
): PearlLoopEdgeStates {
  return replaceEdgeState(edgeStates, edge, (state) =>
    state === null ? "cross" : null,
  );
}

const cycleOrder = [
  null,
  "thread",
  "cross",
] as const satisfies readonly PearlLoopEdgeState[];

export function cyclePearlLoopEdge(
  edgeStates: PearlLoopEdgeStates,
  edge: number,
): PearlLoopEdgeStates {
  return replaceEdgeState(
    edgeStates,
    edge,
    (state) =>
      cycleOrder[(cycleOrder.indexOf(state) + 1) % cycleOrder.length] ?? null,
  );
}

/** 1回のなぞりで通ったマス。直前のマスへ戻ると、最後の1マスを取り消す。隣でないマスへは進まない。 */
export type PearlLoopStrokeCells = readonly number[];

export function movePearlLoopStroke(
  grid: PearlLoopGrid,
  strokeCells: PearlLoopStrokeCells,
  cell: number,
): PearlLoopStrokeCells {
  const current = strokeCells.at(-1);
  if (
    current === undefined ||
    findPearlLoopEdgeBetween(grid, current, cell) === null
  ) {
    return strokeCells;
  }
  return strokeCells.at(-2) === cell
    ? strokeCells.slice(0, -1)
    : [...strokeCells, cell];
}

function listStrokeEdges(
  grid: PearlLoopGrid,
  strokeCells: PearlLoopStrokeCells,
): number[] {
  return strokeCells.slice(1).flatMap(function getCrossedEdge(cell, index) {
    const edge = findPearlLoopEdgeBetween(
      grid,
      strokeCells[index] ?? cell,
      cell,
    );
    return edge === null ? [] : [edge];
  });
}

/** 糸をこの本数以上なぞって消した後は、1本だけ行き過ぎても消すままにする。 */
const OVERRUN_TOLERANT_THREAD_COUNT = 3;

function isErasingStroke(
  edgeStates: PearlLoopEdgeStates,
  strokeEdges: readonly number[],
): boolean {
  const firstBlank = strokeEdges.findIndex(
    (edge) => edgeStates[edge] !== "thread",
  );
  const overrunsByOne =
    firstBlank === strokeEdges.length - 1 &&
    firstBlank >= OVERRUN_TOLERANT_THREAD_COUNT;
  return firstBlank === -1 || overrunsByOne;
}

/** `edgeStates` は、なぞり始める前の盤面。なぞったのが引いてある糸の上だけなら消し、新しい所へ出たら全部引く。 */
export function applyPearlLoopStroke(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
  strokeCells: PearlLoopStrokeCells,
): PearlLoopEdgeStates {
  const strokeEdges = listStrokeEdges(grid, strokeCells);
  const erasing = isErasingStroke(edgeStates, strokeEdges);
  const touched = new Set(strokeEdges);
  return edgeStates.map(function applyToEdge(state, edge) {
    if (!touched.has(edge)) {
      return state;
    }
    if (!erasing) {
      return "thread";
    }
    return state === "thread" ? null : state;
  });
}

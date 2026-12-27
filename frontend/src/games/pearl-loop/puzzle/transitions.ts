import type {
  PearlLoopEdgeState,
  PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopEdgeBetween,
  type PearlLoopGrid,
} from "@/games/pearl-loop/puzzle/grid";

export type PearlLoopCycleDirection = "forward" | "backward";

/** `cross` の間は糸を引かず、× だけを付け外しする。 */
export type PearlLoopInputMode = "thread" | "cross";

const cycleOrder = [
  null,
  "thread",
  "cross",
] as const satisfies readonly PearlLoopEdgeState[];

export function getNextPearlLoopEdgeState(
  state: PearlLoopEdgeState,
  direction: PearlLoopCycleDirection,
  inputMode: PearlLoopInputMode,
): PearlLoopEdgeState {
  if (inputMode === "cross") {
    return state === "cross" ? null : "cross";
  }
  const step = direction === "forward" ? 1 : cycleOrder.length - 1;
  return (
    cycleOrder[(cycleOrder.indexOf(state) + step) % cycleOrder.length] ?? null
  );
}

export function cyclePearlLoopEdge(
  edgeStates: PearlLoopEdgeStates,
  edge: number,
  direction: PearlLoopCycleDirection,
  inputMode: PearlLoopInputMode,
): PearlLoopEdgeStates {
  const state = edgeStates[edge];
  return state === undefined
    ? edgeStates
    : edgeStates.with(
        edge,
        getNextPearlLoopEdgeState(state, direction, inputMode),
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

export function getTracedPearlLoopEdgeState(
  state: PearlLoopEdgeState,
  inputMode: PearlLoopInputMode,
): PearlLoopEdgeState {
  return inputMode === "thread" ? "thread" : (state ?? "cross");
}

/** `edgeStates` は、なぞり始める前の盤面。 */
export function applyPearlLoopStroke(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
  strokeCells: PearlLoopStrokeCells,
  inputMode: PearlLoopInputMode,
): PearlLoopEdgeStates {
  const tracedEdges = new Set(listStrokeEdges(grid, strokeCells));
  return edgeStates.map((state, edge) =>
    tracedEdges.has(edge)
      ? getTracedPearlLoopEdgeState(state, inputMode)
      : state,
  );
}

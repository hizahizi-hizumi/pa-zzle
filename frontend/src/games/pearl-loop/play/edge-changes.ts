import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type {
  PearlLoopEdgeState,
  PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { getPearlLoopEdgeCells } from "@/games/pearl-loop/puzzle/grid";
import { listPearlLoopThreadDirections } from "@/games/pearl-loop/puzzle/loop";

/**
 * 1本の辺に起きた変化。`pearl-passed` は、引いた糸が真珠の2本目になり、真珠を通り抜けたこと。
 * 真珠の決まりに合うかどうかと、真珠の色は区別しない。
 */
export type PearlLoopEdgeChange =
  | "line-drawn"
  | "pearl-passed"
  | "cross-marked"
  | "emptied";

function passesPearl(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  edge: number,
): boolean {
  return getPearlLoopEdgeCells(board, edge).some(
    (cell) =>
      (board.pearls[cell] ?? null) !== null &&
      listPearlLoopThreadDirections(board, edgeStates, cell).length === 2,
  );
}

function getEdgeChange(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  edge: number,
  state: PearlLoopEdgeState,
): PearlLoopEdgeChange {
  switch (state) {
    case "thread":
      return passesPearl(board, edgeStates, edge)
        ? "pearl-passed"
        : "line-drawn";
    case "cross":
      return "cross-marked";
    case null:
      return "emptied";
  }
}

/** 真珠の両側の糸が1度に引かれても通り抜けを1回と数えるため、1本ずつ変えた盤面で見分ける。 */
export function listPearlLoopEdgeChanges(
  board: PearlLoopBoard,
  before: PearlLoopEdgeStates,
  after: PearlLoopEdgeStates,
): PearlLoopEdgeChange[] {
  let edgeStates = before;
  return after.flatMap(function getChange(state, edge) {
    if (state === before[edge]) {
      return [];
    }
    edgeStates = edgeStates.with(edge, state);
    return [getEdgeChange(board, edgeStates, edge, state)];
  });
}

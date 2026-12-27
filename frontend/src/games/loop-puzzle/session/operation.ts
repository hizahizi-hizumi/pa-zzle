import type { LoopPuzzleEdgeState } from "@/games/loop-puzzle/puzzle/edge-state";
import type { LoopPuzzleSession } from "@/games/loop-puzzle/session/session";

/** 1本の辺の状態が変わった知らせ。音を鳴らし終えたかは、値ではなくオブジェクトの同一性で見分ける。 */
export type LoopPuzzleOperation = {
  type: "line-drawn" | "cross-marked" | "emptied";
  edge: number;
};

const operationTypeByEdgeState = {
  line: "line-drawn",
  cross: "cross-marked",
} as const satisfies Record<
  Exclude<LoopPuzzleEdgeState, null>,
  LoopPuzzleOperation["type"]
>;

/**
 * 1回の入力（タップ1回か、なぞりの始めから終わりまで）で変わった辺を、変わった順に並べる。
 * なぞりでは、描画をまたがずに続けて変わった辺も失わないよう、それまでの知らせに足す。
 */
export function followLoopPuzzleOperations(
  operations: readonly LoopPuzzleOperation[],
  before: LoopPuzzleSession,
  after: LoopPuzzleSession,
): readonly LoopPuzzleOperation[] {
  if (before === after) {
    return operations;
  }
  const changed = after.puzzleState.flatMap(
    function createOperation(edgeState, edge): LoopPuzzleOperation[] {
      if (edgeState === before.puzzleState[edge]) {
        return [];
      }
      const type =
        edgeState === null ? "emptied" : operationTypeByEdgeState[edgeState];
      return [{ type, edge }];
    },
  );
  return before.activeStroke === null ? changed : [...operations, ...changed];
}

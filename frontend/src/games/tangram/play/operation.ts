import type { TangramBoard, TangramState } from "@/games/tangram/puzzle/board";
import {
  findTangramObstacle,
  type TangramObstacle,
} from "@/games/tangram/puzzle/covered-area";
import {
  performTangramAction,
  type TangramAction,
} from "@/games/tangram/puzzle/transitions";

type TangramOperationDetail =
  | { type: "turned"; pieceIndex: number }
  | { type: "flipped"; pieceIndex: number }
  | { type: "placed"; pieceIndex: number }
  | { type: "returned"; pieceIndex: number }
  | { type: "rejected"; pieceIndex: number; obstacle: TangramObstacle };

/** 効果音と盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type TangramOperation = TangramOperationDetail & { id: number };

/** 操作を知らせる種類。同じ所へ置き直すのと、手元のピースを置かずに手元へ戻すのは、やめただけなので知らせない。 */
export function describeTangramOperation(
  board: TangramBoard,
  state: TangramState,
  action: TangramAction,
): TangramOperationDetail | null {
  const { pieceIndex } = action;
  const obstacle =
    action.type === "drop"
      ? findTangramObstacle(board, state, pieceIndex, action.center)
      : null;
  if (obstacle !== null) {
    return { type: "rejected", pieceIndex, obstacle };
  }
  const next = performTangramAction(board, state, action);
  if (next === state) {
    return null;
  }
  if (action.type === "flip") {
    return { type: "flipped", pieceIndex };
  }
  if (next[pieceIndex]!.position !== null) {
    return { type: "placed", pieceIndex };
  }
  return {
    type: state[pieceIndex]!.position === null ? "turned" : "returned",
    pieceIndex,
  };
}

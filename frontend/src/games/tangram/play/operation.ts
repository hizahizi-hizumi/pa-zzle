import type { TangramBoard, TangramState } from "@/games/tangram/puzzle/board";
import {
  findTangramObstacle,
  type TangramObstacle,
} from "@/games/tangram/puzzle/covered-area";
import type { DecimalPoint } from "@/games/tangram/puzzle/geometry";
import {
  performTangramAction,
  type TangramAction,
} from "@/games/tangram/puzzle/transitions";

type TangramOperationDetail =
  | { type: "turned"; pieceIndex: number }
  | { type: "flipped"; pieceIndex: number }
  | { type: "placed"; pieceIndex: number }
  | { type: "returned"; pieceIndex: number }
  /** `center` は、離したピースの中心の、影の座標での位置。 */
  | {
      type: "rejected";
      pieceIndex: number;
      obstacle: TangramObstacle;
      center: DecimalPoint;
    };

/** 効果音と盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。 */
export type TangramOperation = TangramOperationDetail & { id: number };

/** 操作を知らせる種類。同じ所へ置き直すのと、手元のピースを置かずに手元へ戻すのは、やめただけなので知らせない。 */
export function describeTangramOperation(
  board: TangramBoard,
  state: TangramState,
  action: TangramAction,
): TangramOperationDetail | null {
  const { pieceIndex } = action;
  if (action.type === "drop") {
    const { center } = action;
    const obstacle = findTangramObstacle(board, state, pieceIndex, center);
    if (obstacle !== null) {
      return { type: "rejected", pieceIndex, obstacle, center };
    }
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

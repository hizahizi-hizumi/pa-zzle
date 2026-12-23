import {
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/rooms";

export function isShikakuRoomCell(
  board: Pick<ShikakuBoard, "columns">,
  rectangles: readonly ShikakuDrawnRectangle[],
  cellIndex: number,
): boolean {
  return rectangles.some(
    (rectangle) =>
      rectangle.roomKind !== null &&
      listShikakuRectangleCellIndices(board, rectangle).includes(cellIndex),
  );
}

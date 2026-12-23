import {
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
} from "@/games/shikaku/puzzle/board";
import {
  isShikakuRoom,
  type ShikakuDrawnRectangle,
} from "@/games/shikaku/puzzle/rooms";

export function isShikakuRoomCell(
  board: Pick<ShikakuBoard, "columns">,
  rectangles: readonly ShikakuDrawnRectangle[],
  cellIndex: number,
): boolean {
  return rectangles.some(
    (rectangle) =>
      isShikakuRoom(rectangle) &&
      listShikakuRectangleCellIndices(board, rectangle).includes(cellIndex),
  );
}

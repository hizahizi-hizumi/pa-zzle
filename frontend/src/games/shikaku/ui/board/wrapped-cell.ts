import {
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";

export function isWrappedShikakuCell(
  board: Pick<ShikakuBoard, "columns">,
  rectangles: readonly ShikakuDrawnRectangle[],
  cellIndex: number,
): boolean {
  return rectangles.some(
    (rectangle) =>
      rectangle.wrapIndex !== null &&
      listShikakuRectangleCellIndices(board, rectangle).includes(cellIndex),
  );
}

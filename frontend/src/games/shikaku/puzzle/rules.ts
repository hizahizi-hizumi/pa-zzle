import {
  getShikakuRectangleArea,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";

/** 数字をちょうど1つだけ含み、その数字がマスの数と同じ四角か。 */
export function isShikakuRectangleFitting(
  board: ShikakuBoard,
  rectangle: ShikakuRectangle,
): boolean {
  const clues = listShikakuRectangleCellIndices(board, rectangle).flatMap(
    (cellIndex) => board.clues[cellIndex] ?? [],
  );
  return clues.length === 1 && clues[0] === getShikakuRectangleArea(rectangle);
}

function coversEveryCellOnce(
  board: ShikakuBoard,
  rectangles: readonly ShikakuRectangle[],
): boolean {
  const coveredCellIndices = rectangles.flatMap((rectangle) =>
    listShikakuRectangleCellIndices(board, rectangle),
  );
  return (
    coveredCellIndices.length === board.clues.length &&
    new Set(coveredCellIndices).size === board.clues.length
  );
}

export function isShikakuSolved(
  board: ShikakuBoard,
  rectangles: readonly ShikakuRectangle[],
): boolean {
  return (
    coversEveryCellOnce(board, rectangles) &&
    rectangles.every((rectangle) => isShikakuRectangleFitting(board, rectangle))
  );
}

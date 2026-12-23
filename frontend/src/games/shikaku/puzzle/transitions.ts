import {
  areSameShikakuRectangles,
  createShikakuRectangleBetweenCells,
  doShikakuRectanglesOverlap,
  getShikakuRectangleArea,
  isShikakuRectangleInsideBoard,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";

const minimumRectangleArea = 2;

export function drawShikakuRectangle(
  board: ShikakuBoard,
  rectangles: readonly ShikakuRectangle[],
  drawn: ShikakuRectangle,
): readonly ShikakuRectangle[] {
  if (
    getShikakuRectangleArea(drawn) < minimumRectangleArea ||
    !isShikakuRectangleInsideBoard(board, drawn) ||
    rectangles.some((rectangle) => areSameShikakuRectangles(rectangle, drawn))
  ) {
    return rectangles;
  }

  return [
    ...rectangles.filter(
      (rectangle) => !doShikakuRectanglesOverlap(rectangle, drawn),
    ),
    drawn,
  ];
}

export function removeShikakuRectangleAt(
  board: ShikakuBoard,
  rectangles: readonly ShikakuRectangle[],
  cellIndex: number,
): readonly ShikakuRectangle[] {
  const cell = createShikakuRectangleBetweenCells(board, cellIndex, cellIndex);
  const remaining = rectangles.filter(
    (rectangle) => !doShikakuRectanglesOverlap(rectangle, cell),
  );
  return remaining.length === rectangles.length ? rectangles : remaining;
}

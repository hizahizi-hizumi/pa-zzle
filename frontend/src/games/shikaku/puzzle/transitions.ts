import {
  areSameShikakuRectangles,
  createShikakuRectangleBetweenCells,
  doShikakuRectanglesOverlap,
  getShikakuRectangleArea,
  isShikakuRectangleInsideBoard,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { isShikakuRectangleFitting } from "@/games/shikaku/puzzle/rules";

/** `isFitting` は、数字とマスの数の決まりに合っているか。 */
export type ShikakuDrawnRectangle = ShikakuRectangle & { isFitting: boolean };

const minimumRectangleArea = 2;

export function drawShikakuRectangle(
  board: ShikakuBoard,
  rectangles: readonly ShikakuDrawnRectangle[],
  { top, left, height, width }: ShikakuRectangle,
): readonly ShikakuDrawnRectangle[] {
  const drawn = { top, left, height, width };
  if (
    getShikakuRectangleArea(drawn) < minimumRectangleArea ||
    !isShikakuRectangleInsideBoard(board, drawn) ||
    rectangles.some((rectangle) => areSameShikakuRectangles(rectangle, drawn))
  ) {
    return rectangles;
  }

  const remaining = rectangles.filter(
    (rectangle) => !doShikakuRectanglesOverlap(rectangle, drawn),
  );
  return [
    ...remaining,
    { ...drawn, isFitting: isShikakuRectangleFitting(board, drawn) },
  ];
}

export function drawShikakuRectangles(
  board: ShikakuBoard,
  drawnInOrder: readonly ShikakuRectangle[],
): readonly ShikakuDrawnRectangle[] {
  return drawnInOrder.reduce<readonly ShikakuDrawnRectangle[]>(
    (rectangles, drawn) => drawShikakuRectangle(board, rectangles, drawn),
    [],
  );
}

export function removeShikakuRectangleAt(
  board: ShikakuBoard,
  rectangles: readonly ShikakuDrawnRectangle[],
  cellIndex: number,
): readonly ShikakuDrawnRectangle[] {
  const cell = createShikakuRectangleBetweenCells(board, cellIndex, cellIndex);
  const remaining = rectangles.filter(
    (rectangle) => !doShikakuRectanglesOverlap(rectangle, cell),
  );
  return remaining.length === rectangles.length ? rectangles : remaining;
}

export function findRemovedShikakuRectangle(
  before: readonly ShikakuDrawnRectangle[],
  after: readonly ShikakuDrawnRectangle[],
): ShikakuDrawnRectangle | null {
  return before.find((rectangle) => !after.includes(rectangle)) ?? null;
}

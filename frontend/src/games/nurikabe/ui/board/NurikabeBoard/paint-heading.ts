import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";

export type PaintHeading = "right" | "left" | "down" | "up";

export function findPaintHeading(
  width: number,
  fromCell: number,
  toCell: number,
): PaintHeading {
  const from = getNurikabeCellPosition(width, fromCell);
  const to = getNurikabeCellPosition(width, toCell);
  if (from.row === to.row) {
    return to.column < from.column ? "left" : "right";
  }
  if (from.column === to.column) {
    return to.row < from.row ? "up" : "down";
  }
  return "right";
}

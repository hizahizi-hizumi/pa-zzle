import type { ShikakuCellPosition } from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/transitions";

export function getShikakuCellAccessibleName(
  { row, column }: ShikakuCellPosition,
  clue: number | null,
  rectangle: ShikakuDrawnRectangle | null,
): string {
  return [
    `${row + 1}行${column + 1}列`,
    ...(clue === null ? [] : [`数字${clue}`]),
    ...(rectangle === null
      ? []
      : [`${rectangle.height}行${rectangle.width}列の四角`]),
    ...(rectangle?.isFitting === false ? ["決まりに反している"] : []),
  ].join(" ");
}

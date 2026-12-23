import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";

export const SHIKAKU_WRAP_COUNT = 6;

/** `wrapIndex` は包みの種類。決まりに反した四角は包まないので `null`。 */
export type ShikakuDrawnRectangle = ShikakuRectangle & {
  wrapIndex: number | null;
};

function getSharedLength(
  start: number,
  length: number,
  otherStart: number,
  otherLength: number,
): number {
  return (
    Math.min(start + length, otherStart + otherLength) -
    Math.max(start, otherStart)
  );
}

function areShikakuRectanglesAdjacent(
  one: ShikakuRectangle,
  other: ShikakuRectangle,
): boolean {
  const sharedRows = getSharedLength(
    one.top,
    one.height,
    other.top,
    other.height,
  );
  const sharedColumns = getSharedLength(
    one.left,
    one.width,
    other.left,
    other.width,
  );
  return (
    (sharedRows === 0 && sharedColumns > 0) ||
    (sharedColumns === 0 && sharedRows > 0)
  );
}

/** 辺で接する包みと違う種類を選ぶ。どの種類も接しているときは、接する数が最も少ない種類にする。 */
export function chooseShikakuWrapIndex(
  rectangles: readonly ShikakuDrawnRectangle[],
  wrapped: ShikakuRectangle,
): number {
  const adjacentCounts: number[] = Array(SHIKAKU_WRAP_COUNT).fill(0);
  for (const rectangle of rectangles) {
    if (
      rectangle.wrapIndex !== null &&
      areShikakuRectanglesAdjacent(rectangle, wrapped)
    ) {
      adjacentCounts[rectangle.wrapIndex] =
        (adjacentCounts[rectangle.wrapIndex] ?? 0) + 1;
    }
  }
  // 種類を散らさず番号の小さいものから使うと、接していない種類が残りやすい。
  return adjacentCounts.indexOf(Math.min(...adjacentCounts));
}

export const _private = { areShikakuRectanglesAdjacent };

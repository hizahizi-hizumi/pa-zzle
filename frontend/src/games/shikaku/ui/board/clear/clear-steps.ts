import { getClearSpreadDelayMs } from "@/games/play-motion";
import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";

function getCenter({ top, left, height, width }: ShikakuRectangle) {
  return { x: left + width / 2, y: top + height / 2 };
}

/** 完成の変化が、それぞれの四角に届く時刻。最後に引いた四角から広がる。`rectangles` と同じ並び。 */
export function listShikakuClearDelaysMs(
  rectangles: readonly ShikakuRectangle[],
): readonly number[] {
  const last = rectangles.at(-1);
  if (!last) {
    return [];
  }
  const origin = getCenter(last);
  const distances = rectangles.map((rectangle) => {
    const { x, y } = getCenter(rectangle);
    return Math.hypot(x - origin.x, y - origin.y);
  });
  const farthest = Math.max(...distances);
  return distances.map((distance) => getClearSpreadDelayMs(distance, farthest));
}

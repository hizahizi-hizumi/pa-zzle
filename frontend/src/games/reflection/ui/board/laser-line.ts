import type {
  ReflectionEntry,
  ReflectionLaserTrace,
} from "@/games/reflection/puzzle/laser";
import {
  FRAME_WIDTH,
  getReflectionLaserPoints,
  LASER_TIP_OUTSET,
  type ReflectionPoint,
} from "@/games/reflection/ui/board/board-geometry";

export const LASER_WIDTH = 0.085;
export const LASER_ARROW_LENGTH = 0.22;
/** 丸い線端が印からはみ出さないように、印の中まで光路の端を入れる。 */
export const LASER_ENTRY_INSET = -FRAME_WIDTH / 2;

const BARE_END_INSET = LASER_WIDTH / 2 - FRAME_WIDTH;

export function formatLaserPoints(points: readonly ReflectionPoint[]): string {
  return points.map(({ x, y }) => `${x},${y}`).join(" ");
}

/** 押した口へ戻る光では、光らせた口に矢印が埋もれないよう、口の手前で止める。 */
export function getLaserArrowTipInset({
  outcome,
}: ReflectionLaserTrace): number {
  return outcome === "reflect" ? 0 : -LASER_TIP_OUTSET;
}

/** `arrowOverlap` は、矢印の先から線の端までの長さ。端の印を付けない光路では null にする。 */
export function getLaserLinePoints(
  size: number,
  entry: ReflectionEntry,
  trace: ReflectionLaserTrace,
  arrowOverlap: number | null,
): string {
  const insets =
    arrowOverlap === null
      ? { entry: BARE_END_INSET, exit: BARE_END_INSET }
      : {
          entry: LASER_ENTRY_INSET,
          exit: getLaserArrowTipInset(trace) + arrowOverlap,
        };
  return formatLaserPoints(
    getReflectionLaserPoints(size, entry, trace, insets),
  );
}

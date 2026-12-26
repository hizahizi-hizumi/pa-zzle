import type {
  ReflectionEntry,
  ReflectionLaserTrace,
} from "@/games/reflection/puzzle/laser";
import {
  getReflectionCellPx,
  getReflectionFrameWidth,
  getReflectionLaserPoints,
  type ReflectionPoint,
} from "@/games/reflection/ui/board/board-geometry";

const LASER_WIDTH = 0.066;
const LASER_MINIMUM_WIDTH_PX = 2.4;
/** 全光路を重ねて見せるときの、光の芯と、そのまわりの光の帯の太さ。帯で盤面が埋まらない細さにする。 */
export const CLEAR_LASER_WIDTH = 0.085;
export const CLEAR_LASER_GLOW_WIDTH = 0.17;
const ARROW_LENGTH = 0.24;
const ARROW_MINIMUM_LENGTH_PX = 8;
const REFLECTED_ARROW_INSET_PX = 1;
/** 端のマスで折り返す光では、口から鏡の面までがこの長さしか空いていない。 */
const ROOM_BEFORE_EDGE_MIRROR = 0.19;
/** 矢印の先から線の端までの長さの、矢印の長さに対する比。 */
const ARROW_OVERLAP_RATIO = 0.6;

export function getLaserWidth(size: number): number {
  return Math.max(
    LASER_WIDTH,
    LASER_MINIMUM_WIDTH_PX / getReflectionCellPx(size),
  );
}

function isTurnedBackAtEdge({ outcome, path }: ReflectionLaserTrace): boolean {
  return outcome === "reflect" && path.length === 1;
}

export function getLaserArrowLength(
  size: number,
  trace: ReflectionLaserTrace,
): number {
  if (isTurnedBackAtEdge(trace)) return ROOM_BEFORE_EDGE_MIRROR;
  return Math.max(
    ARROW_LENGTH,
    ARROW_MINIMUM_LENGTH_PX / getReflectionCellPx(size),
  );
}

export function formatLaserPoints(points: readonly ReflectionPoint[]): string {
  return points.map(({ x, y }) => `${x},${y}`).join(" ");
}

/** 押した口へ戻る光では、光らせた口に矢印が埋もれないよう、口の手前で止める。 */
export function getLaserArrowTipInset(
  size: number,
  trace: ReflectionLaserTrace,
): number {
  if (isTurnedBackAtEdge(trace)) return 0;
  return trace.outcome === "reflect"
    ? REFLECTED_ARROW_INSET_PX / getReflectionCellPx(size)
    : -getReflectionFrameWidth(size);
}

export function getLaserLinePoints(
  size: number,
  entry: ReflectionEntry,
  trace: ReflectionLaserTrace,
  endMarksShown: boolean,
): string {
  const frameEdge = -getReflectionFrameWidth(size);
  return formatLaserPoints(
    getReflectionLaserPoints(size, entry, trace, {
      entry: frameEdge,
      exit: endMarksShown
        ? getLaserArrowTipInset(size, trace) +
          getLaserArrowLength(size, trace) * ARROW_OVERLAP_RATIO
        : frameEdge,
    }),
  );
}

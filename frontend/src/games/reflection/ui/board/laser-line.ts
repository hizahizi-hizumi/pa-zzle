import type {
  ReflectionEntry,
  ReflectionLaserTrace,
} from "@/games/reflection/puzzle/laser";
import {
  getReflectionCellPx,
  getReflectionFrameGap,
  getReflectionLaserPoints,
  type ReflectionPoint,
} from "@/games/reflection/ui/board/board-geometry";

const LASER_WIDTH = 0.066;
const LASER_MINIMUM_WIDTH_PX = 2.4;
/** 全光路を重ねて見せるときの光の太さ。 */
export const CLEAR_LASER_WIDTH = 0.06;
/** 全光路を重ねて見せるとき、光が鏡の手前で曲がり始める所の、マスの中心からの長さ。 */
const CLEAR_LASER_BEND_REACH = 0.34;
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
    : -getReflectionFrameGap(size);
}

function formatPoint({ x, y }: ReflectionPoint): string {
  return `${x} ${y}`;
}

function getLinePath(points: readonly ReflectionPoint[]): string {
  return `M${points.map(formatPoint).join("L")}`;
}

function getPointToward(
  from: ReflectionPoint,
  to: ReflectionPoint,
  distance: number,
): ReflectionPoint {
  const ratio = distance / Math.hypot(to.x - from.x, to.y - from.y);
  return {
    x: from.x + (to.x - from.x) * ratio,
    y: from.y + (to.y - from.y) * ratio,
  };
}

/** 曲がる所を丸めた線。鏡の両面で曲がる2本の光が、鏡を突き抜けて交わって見えないようにする。 */
function getBentPath(points: readonly ReflectionPoint[]): string {
  const [first, ...rest] = points;
  if (first === undefined) return "";
  const segments = rest.map(function renderSegment(point, index) {
    const previous = points[index] ?? point;
    const next = points[index + 2];
    const turned =
      next !== undefined &&
      (previous.x === point.x) !== (point.x === next.x) &&
      (previous.y === point.y) !== (point.y === next.y);
    if (!turned) return `L${formatPoint(point)}`;
    const enter = getPointToward(point, previous, CLEAR_LASER_BEND_REACH);
    const leave = getPointToward(point, next, CLEAR_LASER_BEND_REACH);
    return `L${formatPoint(enter)}Q${formatPoint(point)} ${formatPoint(leave)}`;
  });
  return `M${formatPoint(first)}${segments.join("")}`;
}

export function getLaserLinePath(
  size: number,
  entry: ReflectionEntry,
  trace: ReflectionLaserTrace,
  endMarksShown: boolean,
): string {
  const frameEdge = -getReflectionFrameGap(size);
  const points = getReflectionLaserPoints(size, entry, trace, {
    entry: frameEdge,
    exit: endMarksShown
      ? getLaserArrowTipInset(size, trace) +
        getLaserArrowLength(size, trace) * ARROW_OVERLAP_RATIO
      : frameEdge,
  });
  return endMarksShown ? getLinePath(points) : getBentPath(points);
}

import {
  getPouredRatio,
  type PourTiming,
} from "@/games/water-sort/ui/board/pour/pour-timing";
import {
  getTubeGeometryOf,
  TUBE_MOUTH_Y,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

export type BottleRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

type ScreenPoint = {
  x: number;
  y: number;
};

export type PourDirection = 1 | -1;

export type PourPath = {
  /** 傾ける向き。注ぎ先の左から注ぐときが 1。 */
  direction: PourDirection;
  source: BottleRect;
  /** 注ぎ先のそばに置く所の、元の所からの px。回転の中心は CSS の transform-origin: top と同じ。 */
  offset: ScreenPoint;
  tiltDeg: number;
  sourceSlotsBefore: number;
  sourceSlotsAfter: number;
  timing: PourTiming;
};

/** 幅 345 の盤面で、注ぐ試験管を見出しにかけないために、試験管の口より上に取る空き。 */
export const POUR_HEADROOM = 26;
const LEAN_DEG = 9;
/** 注ぎ先の口の端から縁を入れる深さの、試験管の幅に対する割合。 */
const LIP_INSET_RATIO = 0.14;
/** 注ぎ先の口から縁を浮かせる高さ。 */
const LIP_RISE_PX = 10;
const EDGE_MARGIN_PX = 4;

export type PourPathInput = Omit<
  PourPath,
  "direction" | "offset" | "tiltDeg"
> & {
  destination: BottleRect;
  viewportWidth: number;
  /** 同じ注ぎ先へ注いでいる途中の試験管がある側。 */
  occupiedDirection: PourDirection | null;
};

export function planPourPath({
  destination,
  viewportWidth,
  occupiedDirection,
  ...rest
}: PourPathInput): PourPath {
  const destinationX = destination.left + destination.width / 2;
  const offsetX = destinationX - (rest.source.left + rest.source.width / 2);
  // 真上や真下の試験管へ注ぐときは、画面の広く空いた側に立てる。
  const preferred =
    Math.abs(offsetX) >= 1
      ? toDirection(offsetX)
      : toDirection(destinationX - viewportWidth / 2);
  const preferredPath = createPath(rest, destination, preferred);
  if (occupiedDirection !== preferred) {
    return preferredPath;
  }
  const other = createPath(rest, destination, preferred === 1 ? -1 : 1);
  return staysInViewport(other, viewportWidth) ? other : preferredPath;
}

function toDirection(offset: number): PourDirection {
  return offset >= 0 ? 1 : -1;
}

function createPath(
  rest: Omit<PourPath, "direction" | "offset" | "tiltDeg">,
  destination: BottleRect,
  direction: PourDirection,
): PourPath {
  const { width, inner } = getTubeGeometryOf(destination);
  const unitPx = destination.width / width;
  const innerWidth = (inner.right - inner.left) * unitPx;
  const lip = {
    x:
      destination.left +
      destination.width / 2 -
      direction * innerWidth * (0.5 - LIP_INSET_RATIO),
    y: destination.top + TUBE_MOUTH_Y * unitPx - LIP_RISE_PX,
  };
  const tiltDeg = direction * LEAN_DEG;
  return {
    ...rest,
    direction,
    tiltDeg,
    offset: getOffset(rest.source, lip, direction, tiltDeg),
  };
}

function staysInViewport(
  { source, offset, direction }: PourPath,
  viewportWidth: number,
): boolean {
  const radian = (LEAN_DEG * Math.PI) / 180;
  const centerX = source.left + source.width / 2 + offset.x;
  const farX =
    centerX -
    direction *
      ((source.width / 2) * Math.cos(radian) +
        source.height * Math.sin(radian));
  return farX >= EDGE_MARGIN_PX && farX <= viewportWidth - EDGE_MARGIN_PX;
}

/** 口の縁を `lip` に合わせる位置。 */
function getOffset(
  source: BottleRect,
  lip: ScreenPoint,
  direction: PourDirection,
  tiltDeg: number,
): ScreenPoint {
  const { width, inner } = getTubeGeometryOf(source);
  const unitPx = source.width / width;
  const rimX =
    (direction > 0 ? inner.right : inner.left) * unitPx - source.width / 2;
  const rimY = TUBE_MOUTH_Y * unitPx;
  const radian = (tiltDeg * Math.PI) / 180;
  return {
    x:
      lip.x -
      (rimX * Math.cos(radian) - rimY * Math.sin(radian)) -
      (source.left + source.width / 2),
    y: lip.y - (rimX * Math.sin(radian) + rimY * Math.cos(radian)) - source.top,
  };
}

export function getSourceRemainingSlots(
  { sourceSlotsBefore, sourceSlotsAfter, timing }: PourPath,
  elapsedMs: number,
): number {
  return (
    sourceSlotsBefore +
    (sourceSlotsAfter - sourceSlotsBefore) * getPouredRatio(timing, elapsedMs)
  );
}

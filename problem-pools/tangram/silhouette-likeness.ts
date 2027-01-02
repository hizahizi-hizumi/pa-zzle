import {
  getOutlineShapeKey,
  type Outline,
  readOutline,
  traceOutline,
  turnOutline,
} from "@/games/tangram/problem/generation/outline";
import { toDecimalPackedPoint } from "@/games/tangram/problem/generation/packed-point";
import { listOutlineSolutions } from "@/games/tangram/problem/generation/solutions";
import {
  type DecimalPoint,
  listPolygonEdges,
  type TangramPolygon,
} from "@/games/tangram/puzzle/geometry";
import { TANGRAM_SMALL_LEG } from "@/games/tangram/puzzle/pieces";

/** 影の重心から四方に、格子の点をいくつずつ取るか。 */
const GRID_REACH = 24;
const GRID_SIZE = GRID_REACH * 2 + 1;
const GRID_STEP = 0.15 * TANGRAM_SMALL_LEG;
const WORD_BITS = 32;
const EDGE_TOLERANCE = 1e-6;

/** 影に入る格子の点を、ビットで持つ。 */
type Raster = Uint32Array;

/** 始めの盤面で見える影と、解いている途中で見える形。 */
export type SilhouetteLook = Readonly<{
  cornerCount: number;
  /** 回すか裏返すと重なる影なら同じ値になる。 */
  shapeKey: string;
  /** 45度ずつの回転と裏返しの16通り。先頭は問題の向き。 */
  rasters: readonly Raster[];
  /** ある埋め方から1枚を除いた、6枚の影。 */
  sixPieceKeys: ReadonlySet<string>;
}>;

function getCentroid(points: readonly DecimalPoint[]): DecimalPoint {
  let [doubleArea, x, y] = [0, 0, 0];
  points.forEach((start, index) => {
    const end = points[(index + 1) % points.length]!;
    const cross = start.x * end.y - end.x * start.y;
    doubleArea += cross;
    x += (start.x + end.x) * cross;
    y += (start.y + end.y) * cross;
  });
  return { x: x / doubleArea / 3, y: y / doubleArea / 3 };
}

/** 縁の上の点も、中とみなす。 */
function covers(points: readonly DecimalPoint[], { x, y }: DecimalPoint) {
  let inside = false;
  for (let index = 0; index < points.length; index += 1) {
    const start = points[index]!;
    const end = points[(index + 1) % points.length]!;
    if (
      Math.abs(
        (end.x - start.x) * (y - start.y) - (end.y - start.y) * (x - start.x),
      ) < EDGE_TOLERANCE &&
      Math.min(start.x, end.x) - EDGE_TOLERANCE < x &&
      x < Math.max(start.x, end.x) + EDGE_TOLERANCE &&
      Math.min(start.y, end.y) - EDGE_TOLERANCE < y &&
      y < Math.max(start.y, end.y) + EDGE_TOLERANCE
    ) {
      return true;
    }
    if (
      start.y > y !== end.y > y &&
      x < ((end.x - start.x) * (y - start.y)) / (end.y - start.y) + start.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function createRaster(outline: Outline): Raster {
  const points = outline.map(({ point }) => toDecimalPackedPoint(point));
  const center = getCentroid(points);
  const raster = new Uint32Array(Math.ceil(GRID_SIZE ** 2 / WORD_BITS));
  for (let index = 0; index < GRID_SIZE ** 2; index += 1) {
    const column = (index % GRID_SIZE) - GRID_REACH;
    const row = Math.floor(index / GRID_SIZE) - GRID_REACH;
    if (
      covers(points, {
        x: center.x + column * GRID_STEP,
        y: center.y + row * GRID_STEP,
      })
    ) {
      raster[index >>> 5]! |= 1 << (index & 31);
    }
  }
  return raster;
}

function countBits(word: number): number {
  let bits = word - ((word >>> 1) & 0x55555555);
  bits = (bits & 0x33333333) + ((bits >>> 2) & 0x33333333);
  return Math.imul((bits + (bits >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

function measureRasterOverlap(first: Raster, second: Raster): number {
  let [shared, combined] = [0, 0];
  for (let index = 0; index < first.length; index += 1) {
    shared += countBits(first[index]! & second[index]!);
    combined += countBits(first[index]! | second[index]!);
  }
  return shared / combined;
}

export function describeSilhouette(polygon: TangramPolygon): SilhouetteLook {
  const outline = readOutline(polygon);
  return {
    cornerCount: listPolygonEdges(polygon).length,
    shapeKey: getOutlineShapeKey(outline),
    rasters: [false, true].flatMap((flipped) =>
      Array.from({ length: 8 }, (_, turns) =>
        createRaster(turnOutline(outline, turns, flipped)),
      ),
    ),
    sixPieceKeys: new Set(
      listOutlineSolutions(outline).flatMap((solution) =>
        solution.flatMap((_, removedIndex) => {
          const rest = traceOutline(solution.toSpliced(removedIndex, 1));
          return rest === null ? [] : [getOutlineShapeKey(rest)];
        }),
      ),
    ),
  };
}

/**
 * 重心を合わせ、いちばん重なる向きに回すか裏返したときの、重なる広さ ÷ 合わせた広さ。
 * 格子の点で数えるので、どちらを回すかで少し変わる。両方で測って小さいほうを使い、渡す順で変わらないようにする。
 */
export function measureLikeness(
  first: SilhouetteLook,
  second: SilhouetteLook,
): number {
  return Math.min(
    measureTurnedLikeness(first, second),
    measureTurnedLikeness(second, first),
  );
}

function measureTurnedLikeness(
  turned: SilhouetteLook,
  fixed: SilhouetteLook,
): number {
  return Math.max(
    ...turned.rasters.map((raster) =>
      measureRasterOverlap(raster, fixed.rasters[0]!),
    ),
  );
}

/** 続けて解くと、同じ影か、前の影の解き方がそのまま使える影に見えるか。 */
export function looksAlike(
  first: SilhouetteLook,
  second: SilhouetteLook,
  likenessLimit: number,
): boolean {
  return (
    !first.sixPieceKeys.isDisjointFrom(second.sixPieceKeys) ||
    measureLikeness(first, second) >= likenessLimit
  );
}

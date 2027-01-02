import {
  addLengths,
  createExactLength,
  divideLengthByRootTwo,
  type ExactLength,
  subtractLengths,
  toDecimalLength,
  ZERO_LENGTH,
} from "@/games/tangram/puzzle/exact-length";
import {
  type DecimalPoint,
  getDoubleArea,
  listPolygonEdges,
  measureEdge,
  type TangramPoint,
  type TangramPolygon,
  toDecimalPoint,
} from "@/games/tangram/puzzle/geometry";

export type TangramPieceKind =
  | "large-triangle"
  | "medium-triangle"
  | "small-triangle"
  | "square"
  | "parallelogram";

/** いつも使う7枚。盤面の状態は、この並びの番号でピースを指す。 */
export const tangramPieces = [
  "large-triangle",
  "large-triangle",
  "medium-triangle",
  "parallelogram",
  "square",
  "small-triangle",
  "small-triangle",
] as const satisfies readonly TangramPieceKind[];

/** `turn` は右に45度ずつ回した回数で、同じ形に見える向きは小さいほうの数にそろえる。`flipped` は裏返しているか。 */
export type TangramOrientation = Readonly<{ turn: number; flipped: boolean }>;

/** いちばん小さい三角形の短い辺の長さ。 */
export const TANGRAM_SMALL_LEG = Math.SQRT2;

/** 回す前の形。頂点は、小さい三角形の短い辺を 1 とした座標で時計回りに並べる。 */
const basePolygons: Record<
  TangramPieceKind,
  readonly (readonly [x: number, y: number])[]
> = {
  "large-triangle": [
    [0, 0],
    [2, 0],
    [0, 2],
  ],
  "medium-triangle": [
    [0, 0],
    [1, 1],
    [-1, 1],
  ],
  "small-triangle": [
    [0, 0],
    [1, 0],
    [0, 1],
  ],
  square: [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
  parallelogram: [
    [0, 0],
    [1, 0],
    [2, 1],
    [1, 1],
  ],
};

const turnCounts: Record<TangramPieceKind, number> = {
  "large-triangle": 8,
  "medium-triangle": 8,
  "small-triangle": 8,
  square: 2,
  parallelogram: 4,
};

/** 回して違う形に見える向きの数。 */
export function countTangramTurns(kind: TangramPieceKind): number {
  return turnCounts[kind];
}

export function isTangramPieceFlippable(kind: TangramPieceKind): boolean {
  return kind === "parallelogram";
}

function turnPointRight({ x, y }: TangramPoint): TangramPoint {
  return {
    x: divideLengthByRootTwo(subtractLengths(x, y)),
    y: divideLengthByRootTwo(addLengths(x, y)),
  };
}

function createPolygon(
  kind: TangramPieceKind,
  { turn, flipped }: TangramOrientation,
): TangramPolygon {
  const base = basePolygons[kind].map(([x, y]) => ({
    x: createExactLength(0, flipped ? -x : x),
    y: createExactLength(0, y),
  }));
  // 裏返すと頂点の並びが逆回りになる。
  let polygon: TangramPolygon = flipped
    ? [base[0]!, ...base.slice(1).reverse()]
    : base;
  for (let count = 0; count < turn; count += 1) {
    polygon = polygon.map(turnPointRight);
  }
  return polygon;
}

const polygonsByKind = Object.fromEntries(
  [...new Set<TangramPieceKind>(tangramPieces)].map((kind) => [
    kind,
    [false, true].map((flipped) =>
      Array.from({ length: turnCounts[kind] }, (_, turn) =>
        createPolygon(kind, { turn, flipped }),
      ),
    ),
  ]),
) as Readonly<Record<string, readonly (readonly TangramPolygon[])[]>>;

export function isTangramOrientationOf(
  kind: TangramPieceKind,
  { turn, flipped }: TangramOrientation,
): boolean {
  return (
    Number.isInteger(turn) &&
    turn >= 0 &&
    turn < turnCounts[kind] &&
    (!flipped || isTangramPieceFlippable(kind))
  );
}

/** 先頭の頂点を原点に置いた形。 */
export function getTangramPiecePolygon(
  kind: TangramPieceKind,
  orientation: TangramOrientation,
): TangramPolygon {
  if (!isTangramOrientationOf(kind, orientation)) {
    throw new RangeError(`Tangram ${kind} has no such orientation`);
  }
  return polygonsByKind[kind]![Number(orientation.flipped)]![orientation.turn]!;
}

/** 右に45度回した向き。 */
export function turnTangramOrientation(
  kind: TangramPieceKind,
  { turn, flipped }: TangramOrientation,
): TangramOrientation {
  return { turn: (turn + 1) % turnCounts[kind], flipped };
}

/** 見えている形を左右に裏返した向き。裏返しても回せば同じ形になるピースは、向きを変えない。 */
export function flipTangramOrientation(
  kind: TangramPieceKind,
  orientation: TangramOrientation,
): TangramOrientation {
  const { turn, flipped } = orientation;
  const turnCount = turnCounts[kind];
  return isTangramPieceFlippable(kind)
    ? { turn: (turnCount - turn) % turnCount, flipped: !flipped }
    : orientation;
}

/** 頂点の平均。三角形でも平行四辺形でも重心と同じ点になる。 */
export function getTangramPolygonCenter(polygon: TangramPolygon): DecimalPoint {
  const points = polygon.map(toDecimalPoint);
  return {
    x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
    y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
  };
}

export const TANGRAM_DOUBLE_AREA: ExactLength = tangramPieces
  .map((kind) =>
    getDoubleArea(getTangramPiecePolygon(kind, { turn: 0, flipped: false })),
  )
  .reduce(addLengths);

function removeSameLengths(lengths: readonly ExactLength[]): ExactLength[] {
  return [
    ...new Map(
      lengths.map((length) => [`${length.whole},${length.root}`, length]),
    ).values(),
  ];
}

function listSideSumLengths(): ExactLength[] {
  let sums = [ZERO_LENGTH];
  for (const kind of tangramPieces) {
    const sides = listPolygonEdges(
      getTangramPiecePolygon(kind, { turn: 0, flipped: false }),
    ).map(([start, end]) => measureEdge(start, end).length);
    sums = removeSameLengths([
      ...sums,
      ...sums.flatMap((sum) => sides.map((side) => addLengths(sum, side))),
    ]);
  }
  return sums
    .filter((length) => toDecimalLength(length) > 0)
    .toSorted(
      (first, second) => toDecimalLength(first) - toDecimalLength(second),
    );
}

/** 何枚かのピースの辺を、1枚につき1本ずつつないで作れる長さ。短い順。 */
export const tangramSideSumLengths: readonly ExactLength[] =
  listSideSumLengths();

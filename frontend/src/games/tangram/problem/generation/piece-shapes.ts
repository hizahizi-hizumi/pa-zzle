import {
  createSectorMask,
  type Direction,
  findDirection,
  measureSpans,
  type SectorMask,
  type Spans,
  wrapDirection,
} from "@/games/tangram/problem/generation/eighth-turns";
import {
  type PackedPoint,
  packPoint,
  toDecimalPackedPoint,
  unpackFields,
} from "@/games/tangram/problem/generation/packed-point";
import { toDecimalLength } from "@/games/tangram/puzzle/exact-length";
import {
  type DecimalPoint,
  getDoubleArea,
} from "@/games/tangram/puzzle/geometry";
import {
  countTangramTurns,
  getTangramPiecePolygon,
  isTangramPieceFlippable,
  type TangramOrientation,
  type TangramPieceKind,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";

/**
 * 探索で数える種類の並び。同じ重さの読みのうちどれを選ぶかがこの並びで決まり、問題の難しさの値が変わるので、並べ替えない。
 */
export const searchKinds = [
  "large-triangle",
  "medium-triangle",
  "small-triangle",
  "square",
  "parallelogram",
] as const satisfies readonly TangramPieceKind[];

/** 小さい三角形の短い辺を 1 とした長さ `units + roots × √2`。 */
export type SideLength = Readonly<{ units: number; roots: number }>;

/** 向き `direction` を向く辺の、端から端までの差から長さを求める。ピースの辺の和にならない半端な長さは `null`。 */
export function measureSideLength(
  difference: PackedPoint,
  direction: Direction,
): SideLength | null {
  const [xWhole, xRoot, yWhole, yRoot] = unpackFields(difference);
  let [units, roots] = [xWhole, xRoot];
  if (direction % 2 === 0) {
    const [whole, root] =
      direction % 4 === 0 ? [xWhole, xRoot] : [yWhole, yRoot];
    if (whole % 2 !== 0) {
      return null;
    }
    [units, roots] = [root, whole / 2];
  }
  return units + roots * Math.SQRT2 > 0
    ? { units, roots }
    : { units: 0 - units, roots: 0 - roots };
}

type ShapeCorner = Readonly<{
  /** 角から次の角へ進む向き。角の内側は、ここから時計回りに `size` 個の扇。 */
  start: Direction;
  size: number;
  cover: SectorMask;
}>;

/** 向きを決めたピース。角は時計回りに並べ、先頭の角からの差で持つ。 */
export type PieceShape = Readonly<{
  kind: number;
  orientation: TangramOrientation;
  /** 長さ 1・2 の辺が縦横を向くなら 0、斜めを向くなら 1。 */
  sideFamily: number;
  offsets: readonly PackedPoint[];
  decimalOffsets: readonly DecimalPoint[];
  spans: Spans;
  corners: readonly ShapeCorner[];
  /** 角から次の角までの辺の長さ。 */
  sideLengths: readonly SideLength[];
}>;

function createPieceShape(
  kind: number,
  orientation: TangramOrientation,
): PieceShape {
  const offsets = getTangramPiecePolygon(searchKinds[kind]!, orientation).map(
    packPoint,
  );
  const decimalOffsets = offsets.map(toDecimalPackedPoint);
  const corners = decimalOffsets.map((corner, index) => {
    const start = findDirection(
      corner,
      decimalOffsets[(index + 1) % offsets.length]!,
    );
    const back = findDirection(corner, decimalOffsets.at(index - 1)!);
    const size = wrapDirection(back - start);
    return { start, size, cover: createSectorMask(start, size) };
  });
  return {
    kind,
    orientation,
    sideFamily: orientation.turn % 2,
    offsets,
    decimalOffsets,
    spans: measureSpans(decimalOffsets),
    corners,
    sideLengths: offsets.map(
      (corner, index) =>
        measureSideLength(
          offsets[(index + 1) % offsets.length]! - corner,
          corners[index]!.start,
        )!,
    ),
  };
}

/** 形の並びも `searchKinds` と同じ理由で変えない。 */
export const pieceShapes: readonly PieceShape[] = searchKinds.flatMap(
  (kindName, kind) =>
    (isTangramPieceFlippable(kindName) ? [false, true] : [false]).flatMap(
      (flipped) =>
        Array.from({ length: countTangramTurns(kindName) }, (_, turn) =>
          createPieceShape(kind, { turn, flipped }),
        ),
    ),
);

export const pieceCountsByKind: readonly number[] = searchKinds.map(
  (kindName) => tangramPieces.filter((piece) => piece === kindName).length,
);

/** 種類ごとの面積。いちばん小さい三角形を 1 とする。 */
export const areasByKind: readonly number[] = searchKinds.map(
  (kindName) =>
    toDecimalLength(
      getDoubleArea(
        getTangramPiecePolygon(kindName, { turn: 0, flipped: false }),
      ),
    ) / 2,
);

/** 点に当てる角。 */
export type CornerAnchor = Readonly<{
  shape: number;
  corner: number;
  cover: SectorMask;
}>;

export const cornerAnchors: readonly CornerAnchor[] = pieceShapes.flatMap(
  ({ corners }, shape) =>
    corners.map(({ cover }, corner) => ({ shape, corner, cover })),
);

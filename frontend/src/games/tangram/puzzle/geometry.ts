import {
  addLengths,
  compareLengths,
  createExactLength,
  divideLengthByRootTwo,
  type ExactLength,
  getLengthSign,
  multiplyLengths,
  subtractLengths,
  toDecimalLength,
  ZERO_LENGTH,
} from "@/games/tangram/puzzle/exact-length";

/** x は右、y は下へ増える。 */
export type TangramPoint = Readonly<{ x: ExactLength; y: ExactLength }>;

/** 画面の座標のように、ちょうどの値を持たない点。単位は `ExactLength` と同じ。 */
export type DecimalPoint = Readonly<{ x: number; y: number }>;

/** 頂点を時計回りに並べる。 */
export type TangramPolygon = readonly TangramPoint[];

function scaleLength(
  { whole, root }: ExactLength,
  factor: number,
): ExactLength {
  return createExactLength(whole * factor, root * factor);
}

export function addPoints(
  first: TangramPoint,
  second: TangramPoint,
): TangramPoint {
  return {
    x: addLengths(first.x, second.x),
    y: addLengths(first.y, second.y),
  };
}

export function subtractPoints(
  first: TangramPoint,
  second: TangramPoint,
): TangramPoint {
  return {
    x: subtractLengths(first.x, second.x),
    y: subtractLengths(first.y, second.y),
  };
}

export function isSamePoint(
  first: TangramPoint,
  second: TangramPoint,
): boolean {
  return (
    first.x.whole === second.x.whole &&
    first.x.root === second.x.root &&
    first.y.whole === second.y.whole &&
    first.y.root === second.y.root
  );
}

export function toDecimalPoint({ x, y }: TangramPoint): DecimalPoint {
  return { x: toDecimalLength(x), y: toDecimalLength(y) };
}

function multiplyAcross(
  first: TangramPoint,
  second: TangramPoint,
): ExactLength {
  return subtractLengths(
    multiplyLengths(first.x, second.y),
    multiplyLengths(first.y, second.x),
  );
}

/** `start` から `end` へ進むとき、`point` が右にあれば 1、左にあれば -1、線の上なら 0。 */
export function getTurnSide(
  start: TangramPoint,
  end: TangramPoint,
  point: TangramPoint,
): -1 | 0 | 1 {
  return getLengthSign(
    multiplyAcross(subtractPoints(end, start), subtractPoints(point, start)),
  );
}

export type TangramEdge = readonly [start: TangramPoint, end: TangramPoint];

export function listPolygonEdges(polygon: TangramPolygon): TangramEdge[] {
  return polygon.map((start, index) => [
    start,
    polygon[(index + 1) % polygon.length]!,
  ]);
}

type EdgeMeasure = {
  /** 進む向き。横と縦は -1・0・1 の組、斜めはどちらも 0 でない組。 */
  direction: Readonly<{ x: -1 | 0 | 1; y: -1 | 0 | 1 }>;
  length: ExactLength;
};

export function isEdgeTurnedByEighths(
  start: TangramPoint,
  end: TangramPoint,
): boolean {
  const { x, y } = subtractPoints(end, start);
  const [xSign, ySign] = [getLengthSign(x), getLengthSign(y)];
  return xSign === 0
    ? ySign !== 0
    : ySign === 0 ||
        compareLengths(scaleLength(x, xSign), scaleLength(y, ySign)) === 0;
}

/** 渡せるのは、45度の倍数を向く辺だけ。 */
export function measureEdge(
  start: TangramPoint,
  end: TangramPoint,
): EdgeMeasure {
  const { x, y } = subtractPoints(end, start);
  const direction = { x: getLengthSign(x), y: getLengthSign(y) };
  const side =
    direction.x === 0
      ? scaleLength(y, direction.y)
      : scaleLength(x, direction.x);
  return {
    direction,
    length:
      direction.x !== 0 && direction.y !== 0
        ? multiplyLengths(side, createExactLength(0, 1))
        : side,
  };
}

/** `start` から `direction` へ `length` だけ進んだ点。 */
export function moveAlongEdge(
  start: TangramPoint,
  { x, y }: EdgeMeasure["direction"],
  length: ExactLength,
): TangramPoint {
  const side = x !== 0 && y !== 0 ? divideLengthByRootTwo(length) : length;
  return addPoints(start, { x: scaleLength(side, x), y: scaleLength(side, y) });
}

/** 時計回りなら正になる、面積の2倍。 */
export function getDoubleArea(polygon: TangramPolygon): ExactLength {
  return listPolygonEdges(polygon).reduce(
    (sum, [start, end]) => addLengths(sum, multiplyAcross(start, end)),
    ZERO_LENGTH,
  );
}

/** 横・縦と2つの斜めの向きに測った、多角形の端から端まで。 */
type PolygonSpans = readonly (readonly [
  minimum: ExactLength,
  maximum: ExactLength,
])[];

const spanMeasures: readonly ((point: TangramPoint) => ExactLength)[] = [
  ({ x }) => x,
  ({ y }) => y,
  ({ x, y }) => addLengths(x, y),
  ({ x, y }) => subtractLengths(x, y),
];

function measureSpans(polygon: TangramPolygon): PolygonSpans {
  return spanMeasures.map((measure) => {
    const [first, ...rest] = polygon.map(measure);
    let minimum = first!;
    let maximum = first!;
    for (const value of rest) {
      if (compareLengths(value, minimum) < 0) minimum = value;
      if (compareLengths(value, maximum) > 0) maximum = value;
    }
    return [minimum, maximum];
  });
}

/**
 * 辺や角が触れるだけなら重ならない。渡せるのは、辺がどれも45度の倍数を向く、へこみの無い多角形か線分だけ。
 * その形どうしなら、4つの向きのどれかで離れているかだけで決まる。
 */
export function doConvexPolygonsOverlap(
  first: TangramPolygon,
  second: TangramPolygon,
): boolean {
  const secondSpans = measureSpans(second);
  return measureSpans(first).every(([minimum, maximum], index) => {
    const [otherMinimum, otherMaximum] = secondSpans[index]!;
    return (
      compareLengths(maximum, otherMinimum) > 0 &&
      compareLengths(otherMaximum, minimum) > 0
    );
  });
}

/** 端が触れるだけでも `true`。 */
export function doEdgesMeet(
  firstEdge: TangramEdge,
  secondEdge: TangramEdge,
): boolean {
  const [firstSides, secondSides] = [
    firstEdge.map((point) => getTurnSide(...secondEdge, point)),
    secondEdge.map((point) => getTurnSide(...firstEdge, point)),
  ];
  if (firstSides.every((side) => side === 0)) {
    // 1本の線の上に並ぶので、端から端までが重なるかだけで決まる。
    const secondSpans = measureSpans(secondEdge);
    return measureSpans(firstEdge).every(([minimum, maximum], index) => {
      const [otherMinimum, otherMaximum] = secondSpans[index]!;
      return (
        compareLengths(maximum, otherMinimum) >= 0 &&
        compareLengths(otherMaximum, minimum) >= 0
      );
    });
  }
  return [firstSides, secondSides].every(
    ([startSide, endSide]) => startSide! * endSide! <= 0,
  );
}

function scalePoint({ x, y }: TangramPoint, factor: number): TangramPoint {
  return { x: scaleLength(x, factor), y: scaleLength(y, factor) };
}

/** 辺の上の点では、どちらになるか決まらない。 */
function isPointInsidePolygon(
  polygon: TangramPolygon,
  point: TangramPoint,
): boolean {
  const crossings = listPolygonEdges(polygon).filter(([start, end]) => {
    const startsBelow = compareLengths(start.y, point.y) > 0;
    const endsBelow = compareLengths(end.y, point.y) > 0;
    return (
      startsBelow !== endsBelow &&
      getTurnSide(start, end, point) === (endsBelow ? 1 : -1)
    );
  });
  return crossings.length % 2 === 1;
}

/** 辺や角が触れるだけなら、はみ出さない。`inner` は `doConvexPolygonsOverlap` に渡せる多角形だけ。 */
export function isConvexPolygonInside(
  inner: TangramPolygon,
  outer: TangramPolygon,
): boolean {
  if (
    listPolygonEdges(outer).some((edge) => doConvexPolygonsOverlap(edge, inner))
  ) {
    return false;
  }
  // 境目が `inner` の中を通らないので、中の1点で全体が決まる。頂点の平均を整数のまま扱うため、頂点の数を掛けて比べる。
  const factor = inner.length;
  const center = inner.reduce(addPoints);
  return isPointInsidePolygon(
    outer.map((point) => scalePoint(point, factor)),
    center,
  );
}

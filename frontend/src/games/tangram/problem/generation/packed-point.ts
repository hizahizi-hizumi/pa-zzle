import {
  createExactLength,
  toDecimalLength,
} from "@/games/tangram/puzzle/exact-length";
import type {
  DecimalPoint,
  TangramPoint,
} from "@/games/tangram/puzzle/geometry";

/**
 * 探索で使う点。座標の4つの整数（x の整数・√2、y の整数・√2）を、1つの数に詰めて持つ。
 * 足し算がそのまま平行移動になり、等号で同じ点かが分かり、大小は4つの整数をこの順に比べた結果と同じになる。
 */
export type PackedPoint = number;

const FIELD = 4096;
/** どの点の数も、絶対値がこの半分より小さい。34個の形の番号を掛けて点を足しても、整数のまま表せる。 */
export const POINT_RANGE = FIELD ** 4 / 4;

function packFields(
  xWhole: number,
  xRoot: number,
  yWhole: number,
  yRoot: number,
): PackedPoint {
  return ((xWhole * FIELD + xRoot) * FIELD + yWhole) * FIELD + yRoot;
}

export type PointFields = readonly [
  xWhole: number,
  xRoot: number,
  yWhole: number,
  yRoot: number,
];

export function unpackFields(point: PackedPoint): PointFields {
  let rest = point;
  function takeField(): number {
    const above = Math.floor((rest + FIELD / 2) / FIELD);
    // -0 のまま返すと、輪郭の文字列や等しさの比べ方に出る。
    const field = rest - above * FIELD + 0;
    rest = above;
    return field;
  }
  const yRoot = takeField();
  const yWhole = takeField();
  const xRoot = takeField();
  return [takeField(), xRoot, yWhole, yRoot];
}

export function packPoint({ x, y }: TangramPoint): PackedPoint {
  return packFields(x.whole, x.root, y.whole, y.root);
}

export function unpackPoint(point: PackedPoint): TangramPoint {
  const [xWhole, xRoot, yWhole, yRoot] = unpackFields(point);
  return {
    x: createExactLength(xWhole, xRoot),
    y: createExactLength(yWhole, yRoot),
  };
}

export function toDecimalPackedPoint(point: PackedPoint): DecimalPoint {
  const { x, y } = unpackPoint(point);
  return { x: toDecimalLength(x), y: toDecimalLength(y) };
}

/** 右に45度ずつ `turns` 回し、`flipped` なら先に左右を裏返す。原点を含む影の、角どうしの差にだけ使う。 */
export function turnPackedPoint(
  point: PackedPoint,
  turns: number,
  flipped: boolean,
): PackedPoint {
  let [xWhole, xRoot, yWhole, yRoot] = unpackFields(point);
  if (flipped) {
    [xWhole, xRoot] = [-xWhole, -xRoot];
  }
  for (let count = 0; count < turns; count += 1) {
    [xWhole, xRoot, yWhole, yRoot] = [
      xRoot - yRoot,
      (xWhole - yWhole) / 2,
      xRoot + yRoot,
      (xWhole + yWhole) / 2,
    ];
  }
  return packFields(xWhole, xRoot, yWhole, yRoot);
}

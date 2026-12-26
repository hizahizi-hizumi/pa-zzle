/** 盤面の左上の角を原点に、マスの一辺を 1 とした座標。 */
export type BrushPoint = { x: number; y: number };

/** 地の斜めの境目と同じ、横1に対して縦3の傾きの平筆の先。 */
const nib = {
  topLeft: { x: -0.25, y: -0.27 },
  topRight: { x: 0.07, y: -0.27 },
  bottomRight: { x: 0.25, y: 0.27 },
  bottomLeft: { x: -0.07, y: 0.27 },
} as const satisfies Record<string, BrushPoint>;

function formatPolygon(points: readonly BrushPoint[]): string {
  return `M${points
    .map(({ x, y }) => `${Number(x.toFixed(3))} ${Number(y.toFixed(3))}`)
    .join("L")}Z`;
}

function moveNib({ x, y }: BrushPoint, scale = 1) {
  function moveCorner(corner: BrushPoint): BrushPoint {
    return { x: x + corner.x * scale, y: y + corner.y * scale };
  }
  return {
    topLeft: moveCorner(nib.topLeft),
    topRight: moveCorner(nib.topRight),
    bottomRight: moveCorner(nib.bottomRight),
    bottomLeft: moveCorner(nib.bottomLeft),
  };
}

export function getNibPath(center: BrushPoint, scale: number): string {
  const { topLeft, topRight, bottomRight, bottomLeft } = moveNib(center, scale);
  return formatPolygon([topLeft, topRight, bottomRight, bottomLeft]);
}

/** 縦か横に並ぶ2点の間を、筆先の向きを変えずに引いた跡。 */
export function getBrushStrokePath(from: BrushPoint, to: BrushPoint): string {
  if (from.y === to.y) {
    const [left, right] = from.x <= to.x ? [from, to] : [to, from];
    const start = moveNib(left);
    const end = moveNib(right);
    return formatPolygon([
      start.topLeft,
      end.topRight,
      end.bottomRight,
      start.bottomLeft,
    ]);
  }
  const [upper, lower] = from.y < to.y ? [from, to] : [to, from];
  const start = moveNib(upper);
  const end = moveNib(lower);
  return formatPolygon([
    start.topLeft,
    start.topRight,
    start.bottomRight,
    end.bottomRight,
    end.bottomLeft,
    end.topLeft,
  ]);
}

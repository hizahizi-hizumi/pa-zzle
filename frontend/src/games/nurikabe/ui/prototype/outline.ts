type Point = { x: number; y: number };

const UNIT = 100;

type OutlineOptions = {
  inset?: number;
  radius: number;
  /** 盤の縁に接する角は丸めず、縁にも寄せない。 */
  flushToBoard?: boolean;
  /** 盤の縁の外まで広げる長さ。輪郭をゆがめても縁が欠けないようにする。 */
  overscan?: number;
};

/** マスの集まりの岸をたどり、角を丸めた1本の path にする。 */
export function createRegionPath(
  width: number,
  height: number,
  contains: (x: number, y: number) => boolean,
  { inset = 0, radius, flushToBoard = false, overscan = 0 }: OutlineOptions,
): string {
  const has = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && contains(x, y);
  const edges = new Map<string, Point[]>();
  const add = (from: Point, to: Point) => {
    const key = `${from.x},${from.y}`;
    edges.set(key, [...(edges.get(key) ?? []), to]);
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!has(x, y)) continue;
      if (!has(x, y - 1)) add({ x, y }, { x: x + 1, y });
      if (!has(x + 1, y)) add({ x: x + 1, y }, { x: x + 1, y: y + 1 });
      if (!has(x, y + 1)) add({ x: x + 1, y: y + 1 }, { x, y: y + 1 });
      if (!has(x - 1, y)) add({ x, y: y + 1 }, { x, y });
    }
  }
  const parts: string[] = [];
  while (edges.size > 0) {
    const [firstKey] = edges.keys();
    const [sx, sy] = (firstKey ?? "0,0").split(",").map(Number);
    const start = { x: sx ?? 0, y: sy ?? 0 };
    const loop: Point[] = [start];
    let at = start;
    let direction: Point = { x: 0, y: 0 };
    while (true) {
      const key = `${at.x},${at.y}`;
      const candidates = edges.get(key);
      if (candidates === undefined) break;
      const from = at;
      const heading: Point = direction;
      const next: Point | undefined =
        candidates.length > 1
          ? // 斜めに接するマスはつなげない（内側の右へ曲がる辺を選ぶ）。
            (candidates.find(
              (to) =>
                to.x - from.x === -heading.y && to.y - from.y === heading.x,
            ) ?? candidates[0])
          : candidates[0];
      if (next === undefined) break;
      const rest = candidates.filter((to) => to !== next);
      if (rest.length === 0) edges.delete(key);
      else edges.set(key, rest);
      direction = { x: next.x - at.x, y: next.y - at.y };
      at = next;
      if (at.x === start.x && at.y === start.y) break;
      loop.push(at);
    }
    parts.push(
      toRoundedLoop(loop, {
        width,
        height,
        inset,
        flushToBoard,
        overscan,
        // 斜めに向き合う角は丸めず、間の相手どうしがつながって見えないようにする。
        radiusAt: ({ x, y }) =>
          flushToBoard &&
          has(x - 1, y - 1) === has(x, y) &&
          has(x, y - 1) === has(x - 1, y) &&
          has(x, y) !== has(x, y - 1)
            ? Math.min(radius, 3)
            : radius,
      }),
    );
  }
  return parts.join("");
}

function toRoundedLoop(
  loop: Point[],
  {
    width,
    height,
    inset,
    flushToBoard,
    overscan,
    radiusAt,
  }: {
    width: number;
    height: number;
    inset: number;
    flushToBoard: boolean;
    overscan: number;
    radiusAt: (point: Point) => number;
  },
): string {
  const count = loop.length;
  const corners = loop.flatMap((point, index) => {
    const before = loop[(index - 1 + count) % count] ?? point;
    const after = loop[(index + 1) % count] ?? point;
    const into = { x: point.x - before.x, y: point.y - before.y };
    const out = { x: after.x - point.x, y: after.y - point.y };
    if (into.x === out.x && into.y === out.y) return [];
    return [{ point, into, out }];
  });
  const isOnEdge = (p: Point) =>
    p.x === 0 || p.y === 0 || p.x === width || p.y === height;
  const placed = corners.map(({ point, into, out }) => {
    // 時計回りにたどるので、進む向きの右が内側。
    const insetFor = (dir: Point) => {
      const onBoardEdge =
        flushToBoard &&
        ((dir.x !== 0 && (point.y === 0 || point.y === height)) ||
          (dir.y !== 0 && (point.x === 0 || point.x === width)));
      return onBoardEdge ? -overscan : inset;
    };
    const a = insetFor(into);
    const b = insetFor(out);
    return {
      x: point.x * UNIT + -into.y * a + -out.y * b,
      y: point.y * UNIT + into.x * a + out.x * b,
      into,
      out,
      radius: flushToBoard && isOnEdge(point) ? 0 : radiusAt(point),
    };
  });
  return `${placed
    .map((corner, index) => {
      const { x, y, into, out, radius: r } = corner;
      const start = `${x - into.x * r} ${y - into.y * r}`;
      const end = `${x + out.x * r} ${y + out.y * r}`;
      return `${index === 0 ? "M" : "L"}${start}Q${x} ${y} ${end}`;
    })
    .join("")}Z`;
}

type Point = { x: number; y: number };

/** 1マスの辺の長さ。盤面の絵は、この長さを単位にした座標で描く。 */
export const CELL_LENGTH = 100;

/** 壁と囲んだ庭は互いの縁を共有するので、角の丸みもそろえる。 */
export const WALL_CORNER_RADIUS = 9;

/** 斜めに向き合う角を同じだけ丸めると、間の地が太く見えて、斜めの相手どうしがつながって見える。 */
export const FACING_CORNER_RADIUS = 3;

/** マスの集まりの輪郭を、角を丸めた SVG の path にする。盤の縁にある角は丸めない。離れた集まりと内側の穴は、別の輪にする。 */
export function createRegionOutline(
  width: number,
  height: number,
  includes: (cellIndex: number) => boolean,
  radius: number,
): string {
  function has(x: number, y: number): boolean {
    return (
      x >= 0 && y >= 0 && x < width && y < height && includes(y * width + x)
    );
  }

  function isOnBoardEdge({ x, y }: Point): boolean {
    return x === 0 || y === 0 || x === width || y === height;
  }

  function isFacingCorner({ x, y }: Point): boolean {
    return (
      has(x - 1, y - 1) === has(x, y) &&
      has(x, y - 1) === has(x - 1, y) &&
      has(x, y) !== has(x, y - 1)
    );
  }

  function getCornerRadius(point: Point): number {
    if (isOnBoardEdge(point)) {
      return 0;
    }
    return isFacingCorner(point)
      ? Math.min(radius, FACING_CORNER_RADIUS)
      : radius;
  }

  function toRoundedPath(loop: readonly Point[]): string {
    const corners = loop.flatMap((point, index) => {
      const before = loop.at(index - 1) ?? point;
      const after = loop[(index + 1) % loop.length] ?? point;
      const incoming = { x: point.x - before.x, y: point.y - before.y };
      const outgoing = { x: after.x - point.x, y: after.y - point.y };
      if (incoming.x === outgoing.x && incoming.y === outgoing.y) {
        return [];
      }
      const x = point.x * CELL_LENGTH;
      const y = point.y * CELL_LENGTH;
      const cornerRadius = getCornerRadius(point);
      return [
        `${x - incoming.x * cornerRadius} ${y - incoming.y * cornerRadius}Q${x} ${y} ${x + outgoing.x * cornerRadius} ${y + outgoing.y * cornerRadius}`,
      ];
    });
    return `M${corners.join("L")}Z`;
  }

  return traceLoops(width, height, has).map(toRoundedPath).join("");
}

/** 壁の下に敷く庭の輪郭。角張った輪郭に丸い輪郭も重ね、丸い角の外に盤の色を残さない。 */
export function createGardenOutline(
  width: number,
  height: number,
  includes: (cellIndex: number) => boolean,
): string {
  return [0, WALL_CORNER_RADIUS]
    .map((radius) => createRegionOutline(width, height, includes, radius))
    .join("");
}

/** 角だけで接する2つの集まりの、4つのマスの丸い角の間に残るすき間を、SVG の path にする。 */
export function createDiagonalGapPath(
  width: number,
  height: number,
  includes: (cellIndex: number) => boolean,
  radius: number,
): string {
  return Array.from({ length: height - 1 }, (_, row) =>
    Array.from({ length: width - 1 }, (_, column) => {
      const topLeft = row * width + column;
      const falling = [topLeft, topLeft + width + 1].map(includes);
      const rising = [topLeft + 1, topLeft + width].map(includes);
      const touchesOnlyAtCorner =
        (falling.every(Boolean) && !rising.some(Boolean)) ||
        (rising.every(Boolean) && !falling.some(Boolean));
      if (!touchesOnlyAtCorner) {
        return "";
      }
      const x = (column + 1) * CELL_LENGTH;
      const y = (row + 1) * CELL_LENGTH;
      return `M${x - radius} ${y}Q${x} ${y} ${x} ${y - radius}Q${x} ${y} ${x + radius} ${y}Q${x} ${y} ${x} ${y + radius}Q${x} ${y} ${x - radius} ${y}Z`;
    }),
  )
    .flat()
    .join("");
}

/** 集まりと外との境の辺を、集まりを右手に見る向きにつないで輪にする。 */
function traceLoops(
  width: number,
  height: number,
  has: (x: number, y: number) => boolean,
): Point[][] {
  const edges = new Map<string, Point[]>();

  function getKey({ x, y }: Point): string {
    return `${x},${y}`;
  }

  function addEdge(from: Point, to: Point) {
    edges.set(getKey(from), [...(edges.get(getKey(from)) ?? []), to]);
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!has(x, y)) {
        continue;
      }
      if (!has(x, y - 1)) addEdge({ x, y }, { x: x + 1, y });
      if (!has(x + 1, y)) addEdge({ x: x + 1, y }, { x: x + 1, y: y + 1 });
      if (!has(x, y + 1)) addEdge({ x: x + 1, y: y + 1 }, { x, y: y + 1 });
      if (!has(x - 1, y)) addEdge({ x, y: y + 1 }, { x, y });
    }
  }

  // 斜めに接するマスの間の角では、輪郭が2本通る。
  const crossings = new Set(
    Array.from(edges).flatMap(([key, ends]) => (ends.length > 1 ? [key] : [])),
  );

  function takeEdge(from: Point, heading: Point | null): Point | undefined {
    const key = getKey(from);
    const candidates = edges.get(key) ?? [];
    // 斜めに接するマスを別の輪に分けるため、2本通る角では右へ曲がる辺だけを選ぶ。
    const next =
      heading !== null && crossings.has(key)
        ? candidates.find(
            (to) => to.x - from.x === -heading.y && to.y - from.y === heading.x,
          )
        : candidates[0];
    if (next === undefined) {
      return undefined;
    }
    const rest = candidates.filter((to) => to !== next);
    if (rest.length === 0) {
      edges.delete(key);
    } else {
      edges.set(key, rest);
    }
    return next;
  }

  const loops: Point[][] = [];
  for (const [firstEnd] of edges.values()) {
    if (firstEnd === undefined) {
      continue;
    }
    const loop: Point[] = [];
    let at = firstEnd;
    let next = takeEdge(at, null);
    while (next !== undefined) {
      loop.push(at);
      const heading: Point = { x: next.x - at.x, y: next.y - at.y };
      at = next;
      next = takeEdge(at, heading);
    }
    loops.push(loop);
  }
  return loops;
}

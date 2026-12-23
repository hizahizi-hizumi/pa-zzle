/** 盤面の幅を100とした長さで表す、溶けた金属のしずく。角の丸い四角に近い丸。 */
export type Drop = { x: number; y: number; a: number; b: number };

export type Grid = {
  left: number;
  top: number;
  columns: number;
  rows: number;
  step: number;
  values: Float32Array;
};

type DistanceAt = (x: number, y: number) => number;

function hash(x: number, y: number): number {
  let value = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

/** なめらかな凹凸。-1〜1。 */
export function noise(x: number, y: number): number {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const u = x - column;
  const v = y - row;
  const su = u * u * (3 - 2 * u);
  const sv = v * v * (3 - 2 * v);
  const top = hash(column, row) * (1 - su) + hash(column + 1, row) * su;
  const bottom =
    hash(column, row + 1) * (1 - su) + hash(column + 1, row + 1) * su;
  return (top * (1 - sv) + bottom * sv) * 2 - 1;
}

/** しずくの縁までの距離。中が負。 */
function getDropDistance(drop: Drop, x: number, y: number): number {
  const u = Math.abs(x - drop.x) / drop.a;
  const v = Math.abs(y - drop.y) / drop.b;
  const size = Math.cbrt(u * u * u + v * v * v);
  if (size < 1e-4) {
    return -Math.min(drop.a, drop.b);
  }
  const slopeX = (u / size) ** 2 / drop.a;
  const slopeY = (v / size) ** 2 / drop.b;
  return (size - 1) / Math.hypot(slopeX, slopeY);
}

/** 2つの距離を、`reach` の近さから首がつながるように混ぜる。 */
export function join(first: number, second: number, reach: number): number {
  const near = Math.max(reach - Math.abs(first - second), 0) / reach;
  return Math.min(first, second) - (near * near * reach) / 4;
}

export function getDropsDistance(
  drops: readonly Drop[],
  reach: number,
): DistanceAt {
  return (x, y) => {
    let distance = 1e3;
    for (const drop of drops) {
      distance = join(distance, getDropDistance(drop, x, y), reach);
    }
    return distance;
  };
}

export function sampleGrid(
  distanceAt: DistanceAt,
  box: { left: number; top: number; right: number; bottom: number },
  step: number,
): Grid {
  // 動いている間に縁が揺れないよう、格子は盤面に固定する。
  const left = Math.floor(box.left / step) * step;
  const top = Math.floor(box.top / step) * step;
  const columns = Math.ceil((box.right - left) / step) + 1;
  const rows = Math.ceil((box.bottom - top) / step) + 1;
  const values = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      values[row * columns + column] = distanceAt(
        left + column * step,
        top + row * step,
      );
    }
  }
  return { left, top, columns, rows, step, values };
}

export function sampleDrops(
  drops: readonly Drop[],
  reach: number,
  margin: number,
  step: number,
): Grid {
  return sampleGrid(
    getDropsDistance(drops, reach),
    {
      left: Math.min(...drops.map(({ x, a }) => x - a)) - margin,
      right: Math.max(...drops.map(({ x, a }) => x + a)) + margin,
      top: Math.min(...drops.map(({ y, b }) => y - b)) - margin,
      bottom: Math.max(...drops.map(({ y, b }) => y + b)) + margin,
    },
    step,
  );
}

type ContourOptions = {
  /** 縁からの距離。負なら内側の等高線。 */
  level: number;
  shiftY?: number;
  roughness?: { amount: number; scale: number; seed: number };
};

/** 同じ距離の所を結んだ輪を、SVG のパスにする。 */
export function traceContour(
  grid: Grid,
  { level, shiftY = 0, roughness }: ContourOptions,
): string {
  const { left, top, columns, rows, step } = grid;
  const values = new Float32Array(grid.values.length);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column;
      let value = grid.values[index]! - level;
      if (roughness && Math.abs(value) < 6) {
        const { amount, scale, seed } = roughness;
        value +=
          amount *
          noise(
            (left + column * step) * scale + seed * 17.3,
            (top + row * step) * scale + seed * 5.7,
          );
      }
      // 端は必ず外側にして、輪を閉じる。
      const edge =
        row === 0 || column === 0 || row === rows - 1 || column === columns - 1;
      values[index] = edge ? Math.max(value, 0.01) : value;
    }
  }

  // 辺の番号: 横の辺は偶数、縦の辺は奇数。
  const next = new Map<number, number>();
  const points = new Map<number, [number, number]>();
  const crossing = (from: number, to: number, key: number) => {
    if (!points.has(key)) {
      const start = values[from]!;
      const ratio = start / (start - values[to]!);
      const x = (from % columns) + ((to % columns) - (from % columns)) * ratio;
      const y =
        Math.floor(from / columns) +
        (Math.floor(to / columns) - Math.floor(from / columns)) * ratio;
      points.set(key, [left + x * step, top + y * step + shiftY]);
    }
    return key;
  };
  for (let row = 0; row < rows - 1; row += 1) {
    for (let column = 0; column < columns - 1; column += 1) {
      const nw = row * columns + column;
      const ne = nw + 1;
      const sw = nw + columns;
      const se = sw + 1;
      const code =
        (values[nw]! < 0 ? 8 : 0) |
        (values[ne]! < 0 ? 4 : 0) |
        (values[se]! < 0 ? 2 : 0) |
        (values[sw]! < 0 ? 1 : 0);
      if (code === 0 || code === 15) {
        continue;
      }
      const north = () => crossing(nw, ne, nw * 2);
      const south = () => crossing(sw, se, sw * 2);
      const west = () => crossing(nw, sw, nw * 2 + 1);
      const east = () => crossing(ne, se, ne * 2 + 1);
      // 内側をいつも右に見て進む。
      switch (code) {
        case 1:
          next.set(south(), west());
          break;
        case 2:
          next.set(east(), south());
          break;
        case 3:
          next.set(east(), west());
          break;
        case 4:
          next.set(north(), east());
          break;
        case 5:
          next.set(north(), west());
          next.set(south(), east());
          break;
        case 6:
          next.set(north(), south());
          break;
        case 7:
          next.set(north(), west());
          break;
        case 8:
          next.set(west(), north());
          break;
        case 9:
          next.set(south(), north());
          break;
        case 10:
          next.set(west(), south());
          next.set(east(), north());
          break;
        case 11:
          next.set(east(), north());
          break;
        case 12:
          next.set(west(), east());
          break;
        case 13:
          next.set(south(), east());
          break;
        case 14:
          next.set(west(), south());
          break;
      }
    }
  }

  let path = "";
  while (next.size > 0) {
    const [start] = next.keys();
    const loop: [number, number][] = [];
    let current = start;
    while (current !== undefined && next.has(current)) {
      loop.push(points.get(current)!);
      const following: number | undefined = next.get(current);
      next.delete(current);
      current = following;
    }
    if (loop.length < 4) {
      continue;
    }
    // 隣り合う点の真ん中を通る曲線にして、格子の角を消す。
    const [lastX, lastY] = loop[loop.length - 1]!;
    const [firstX, firstY] = loop[0]!;
    path += `M${((lastX + firstX) / 2).toFixed(2)} ${((lastY + firstY) / 2).toFixed(2)}`;
    for (const [index, [x, y]] of loop.entries()) {
      const [nextX, nextY] = loop[(index + 1) % loop.length]!;
      path += `Q${x.toFixed(2)} ${y.toFixed(2)} ${((x + nextX) / 2).toFixed(2)} ${((y + nextY) / 2).toFixed(2)}`;
    }
    path += "Z";
  }
  return path;
}

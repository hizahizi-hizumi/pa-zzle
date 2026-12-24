import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
import {
  getThreadPath,
  type ThreadTrail,
} from "@/games/pearl-loop/ui/board/thread-path";

/** 引いたばかりの糸。`cells` を順にたどり、`tip` 本目まで見えている。 */
export type ThreadGrowth = { cells: readonly number[]; tip: number };

function getLink(one: number, other: number): string {
  return `${Math.min(one, other)}-${Math.max(one, other)}`;
}

function interpolate(
  from: BoardPoint,
  to: BoardPoint,
  ratio: number,
): BoardPoint {
  return {
    x: from.x + (to.x - from.x) * ratio,
    y: from.y + (to.y - from.y) * ratio,
  };
}

/** 新しく引いた辺を、`isHead` に近い端が最後になるように1続きに並べる。 */
export function orderDrawnCells(
  drawnEdges: readonly (readonly [number, number])[],
  measureFromPointer: (cell: number) => number,
): number[] {
  const neighbors = new Map<number, number[]>();
  for (const [one, other] of drawnEdges) {
    neighbors.set(one, [...(neighbors.get(one) ?? []), other]);
    neighbors.set(other, [...(neighbors.get(other) ?? []), one]);
  }
  const ends = [...neighbors.keys()].filter(
    (cell) => neighbors.get(cell)?.length === 1,
  );
  const head = (ends.length > 0 ? ends : [...neighbors.keys()]).toSorted(
    (one, other) => measureFromPointer(one) - measureFromPointer(other),
  )[0];
  if (head === undefined) {
    return [];
  }
  const cells = [head];
  const visited = new Set(cells);
  for (;;) {
    const next = (neighbors.get(cells.at(-1) ?? head) ?? []).find(
      (cell) => !visited.has(cell),
    );
    if (next === undefined) {
      return cells.toReversed();
    }
    cells.push(next);
    visited.add(next);
  }
}

/** 糸の先の位置と向き。向きは度で表す。 */
export function getGrowthTip(
  { cells, tip }: ThreadGrowth,
  toPoint: (cell: number) => BoardPoint,
): BoardPoint & { angle: number } {
  const index = Math.min(cells.length - 2, Math.floor(tip));
  const from = toPoint(cells[index] ?? 0);
  const to = toPoint(cells[index + 1] ?? 0);
  return {
    ...interpolate(from, to, tip - index),
    angle: (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI,
  };
}

/** 糸の先から `length` 本だけ後ろまでの道筋。 */
export function getWakePath(
  growth: ThreadGrowth,
  length: number,
  toPoint: (cell: number) => BoardPoint,
): string {
  const from = Math.max(0, growth.tip - length);
  const points = [
    getGrowthTip({ ...growth, tip: from }, toPoint),
    ...growth.cells
      .slice(Math.floor(from) + 1, Math.ceil(growth.tip))
      .map(toPoint),
    getGrowthTip(growth, toPoint),
  ];
  return getThreadPath(points, false);
}

/** `trail` のうち、まだ伸びていない所を除いた道筋。`sway` は、最後の1本の真ん中が横へ振れている長さ。 */
export function getGrowingPath(
  { cells, closed }: ThreadTrail,
  growth: ThreadGrowth,
  sway: number,
  toPoint: (cell: number) => BoardPoint,
): string {
  const orderByLink = new Map(
    growth.cells
      .slice(1)
      .map((cell, order) => [getLink(growth.cells[order] ?? 0, cell), order]),
  );
  const route = closed ? [...cells, cells[0] ?? 0] : [...cells];
  const lastOrder = growth.cells.length - 2;

  function findOrder(index: number): number | undefined {
    return orderByLink.get(getLink(route[index] ?? 0, route[index + 1] ?? 0));
  }

  const links = Array.from({ length: route.length - 1 }, (_, index) => index);
  if (!links.some((index) => findOrder(index) !== undefined)) {
    return getThreadPath(cells.map(toPoint), closed);
  }
  const firstPending = links.findIndex(
    (index) => (findOrder(index) ?? -1) >= Math.floor(growth.tip),
  );
  // 輪は、まだつながっていない所から描き始めて、1続きの糸にする。
  if (closed && firstPending >= 0) {
    const start = firstPending + 1;
    return getGrowingPath(
      {
        cells: [
          ...route.slice(start, -1),
          ...route.slice(0, start),
          route[start] ?? route[0] ?? 0,
        ],
        closed: false,
      },
      growth,
      sway,
      toPoint,
    );
  }
  if (closed) {
    return getThreadPath(cells.map(toPoint), true);
  }

  const runs: BoardPoint[][] = [[toPoint(route[0] ?? 0)]];
  for (const index of links) {
    const from = route[index] ?? 0;
    const to = route[index + 1] ?? 0;
    const order = findOrder(index);
    const shown =
      order === undefined ? 1 : Math.min(1, Math.max(0, growth.tip - order));
    const run = runs.at(-1) ?? [];
    const alongGrowth = growth.cells[order ?? 0] === from;
    const near = alongGrowth ? from : to;
    const far = alongGrowth ? to : from;
    const tip = interpolate(toPoint(near), toPoint(far), shown);
    const bow = interpolate(toPoint(near), tip, 0.5);
    const horizontal = toPoint(from).y === toPoint(to).y;
    const bowed = {
      x: bow.x + (horizontal ? 0 : sway),
      y: bow.y + (horizontal ? sway : 0),
    };
    const bends = order === lastOrder && sway !== 0 ? [bowed] : [];
    if (shown === 1) {
      run.push(...bends, toPoint(to));
    } else if (alongGrowth) {
      run.push(...(shown > 0 ? [...bends, tip] : []));
      runs.push([toPoint(to)]);
    } else {
      runs.push([...(shown > 0 ? [tip, ...bends] : []), toPoint(to)]);
    }
  }
  return runs.map((run) => getThreadPath(run, false)).join("");
}

import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
import {
  getLink,
  getThreadPath,
  interpolate,
  type ThreadTrail,
} from "@/games/pearl-loop/ui/board/thread-path";

/** 引いたばかりの糸。`cells` を順にたどり、`tip` 本目まで見えている。 */
export type ThreadGrowth = { cells: readonly number[]; tip: number };

/** 最後に引いた1本。`to` が、指の着いたマス。 */
export type LastDrawnLink = { from: number; to: number };

/** 新しく引いた辺を、指に近い端が最後になるように1続きに並べる。 */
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

/** 道筋の上の位置。マスの順の番号を整数とし、となりのマスまでを 1 とする。 */
type Span = { from: number; to: number };

/** となり合う2マスを結ぶ糸の、見えている割合と、見えている側。 */
type Link = { shown: number; fromStart: boolean };

function listShownSpans(links: readonly Link[]): Span[] {
  const spans: Span[] = [];
  for (const [index, { shown, fromStart }] of links.entries()) {
    if (shown === 0) {
      continue;
    }
    const span = fromStart
      ? { from: index, to: index + shown }
      : { from: index + 1 - shown, to: index + 1 };
    const previous = spans.at(-1);
    if (previous?.to === span.from) {
      previous.to = span.to;
    } else {
      spans.push(span);
    }
  }
  return spans;
}

/** `points` を順に結ぶ線の、`from` から `to` まで。 */
function drawSpan(points: readonly BoardPoint[], { from, to }: Span): string {
  function getPointAt(position: number): BoardPoint {
    const index = Math.min(Math.floor(position), points.length - 2);
    const start = points[index] ?? { x: 0, y: 0 };
    return interpolate(start, points[index + 1] ?? start, position - index);
  }

  return getThreadPath(
    [
      getPointAt(from),
      ...points.slice(Math.floor(from) + 1, Math.ceil(to)),
      getPointAt(to),
    ],
    false,
  );
}

/** `trail` のうち、まだ伸びていない所を除いた道筋。 */
export function getGrowingPath(
  { cells, closed }: ThreadTrail,
  growth: ThreadGrowth,
  toPoint: (cell: number) => BoardPoint,
): string {
  const orderByLink = new Map(
    growth.cells
      .slice(1)
      .map((cell, order) => [getLink(growth.cells[order] ?? 0, cell), order]),
  );

  function getShownLink(from: number, to: number): Link {
    const order = orderByLink.get(getLink(from, to));
    return order === undefined
      ? { shown: 1, fromStart: true }
      : {
          shown: Math.min(1, Math.max(0, growth.tip - order)),
          fromStart: growth.cells[order] === from,
        };
  }

  function listLinks(route: readonly number[]): Link[] {
    return route
      .slice(1)
      .map((cell, index) => getShownLink(route[index] ?? 0, cell));
  }

  const route = closed ? [...cells, cells[0] ?? 0] : [...cells];
  const links = listLinks(route);
  const lastHidden = links.findIndex(
    ({ shown }, index) =>
      shown < 1 && links[(index + 1) % links.length]?.shown === 1,
  );
  if (links.every(({ shown }) => shown === 1)) {
    return getThreadPath(cells.map(toPoint), closed);
  }
  // 輪は、まだつながっていない所の次から描き始めて、1続きの糸にする。
  const start = closed ? (lastHidden + 1) % cells.length : 0;
  const drawnRoute = closed
    ? [...cells.slice(start), ...cells.slice(0, start), cells[start] ?? 0]
    : route;
  const drawnLinks = listLinks(drawnRoute);
  const drawnPoints = drawnRoute.map(toPoint);
  return listShownSpans(drawnLinks)
    .map((span) => drawSpan(drawnPoints, span))
    .join("");
}

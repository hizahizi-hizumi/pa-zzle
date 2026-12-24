import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
import {
  getThreadPath,
  interpolate,
  THREAD_CORNER_REACH,
  type ThreadTrail,
  toPathPoint,
} from "@/games/pearl-loop/ui/board/thread-path";

/** 引いたばかりの糸。`cells` を順にたどり、`tip` 本目まで見えている。 */
export type ThreadGrowth = { cells: readonly number[]; tip: number };

function getLink(one: number, other: number): string {
  return `${Math.min(one, other)}-${Math.max(one, other)}`;
}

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

/** 1続きの線分か、角の曲線。`controls` は2点なら線分、3点なら二次曲線。 */
type Piece = Span & { controls: readonly BoardPoint[] };

/** となり合う2マスを結ぶ糸の、見えている割合と、見えている側。 */
type Link = { shown: number; fromStart: boolean };

/** 曲線を縮めた制御点から、`ratio` で切った前の側と後の側を返す。 */
function splitCurve(
  controls: readonly BoardPoint[],
  ratio: number,
): [BoardPoint[], BoardPoint[]] {
  const before: BoardPoint[] = [];
  const after: BoardPoint[] = [];
  let points = [...controls];
  while (points.length > 0) {
    before.push(points[0] as BoardPoint);
    after.unshift(points.at(-1) as BoardPoint);
    points = points
      .slice(1)
      .map((point, index) =>
        interpolate(points[index] as BoardPoint, point, ratio),
      );
  }
  return [before, after];
}

function clipPiece({ from, to, controls }: Piece, span: Span): Piece | null {
  const start = Math.max(from, span.from);
  const end = Math.min(to, span.to);
  if (end <= start) {
    return null;
  }
  const [untilEnd] = splitCurve(controls, (end - from) / (to - from));
  const [, clipped] = splitCurve(untilEnd, (start - from) / (end - from));
  return { from: start, to: end, controls: clipped };
}

/** 糸の両側が見えている割合に合わせて角を丸め、つながる瞬間に形が飛ばないようにする。 */
function listPieces(
  points: readonly BoardPoint[],
  links: readonly Link[],
  closed: boolean,
): Piece[] {
  const last = links.length;

  function getReach(index: number): number {
    if (!closed && (index === 0 || index === last)) {
      return 0;
    }
    const before = links.at(index - 1)?.shown ?? 0;
    const after = links[index % last]?.shown ?? 0;
    return THREAD_CORNER_REACH * Math.min(before, after);
  }

  function getPoint(index: number): BoardPoint {
    return points[index] ?? { x: 0, y: 0 };
  }

  const lines = links.map(function createLine(_, index): Piece {
    const start = getPoint(index);
    const end = getPoint(index + 1);
    const from = getReach(index);
    const to = 1 - getReach(index + 1);
    return {
      from: index + from,
      to: index + to,
      controls: [interpolate(start, end, from), interpolate(start, end, to)],
    };
  });
  const corners = Array.from({ length: last + 1 }, (_, index) => index)
    .filter((index) => getReach(index) > 0)
    .map(function createCorner(index): Piece {
      const reach = getReach(index);
      const corner = getPoint(index);
      return {
        from: index - reach,
        to: index + reach,
        controls: [
          interpolate(
            corner,
            points[index === 0 ? last - 1 : index - 1] ?? corner,
            reach,
          ),
          corner,
          interpolate(
            corner,
            points[index === last ? 1 : index + 1] ?? corner,
            reach,
          ),
        ],
      };
    });
  return [...lines, ...corners].toSorted((one, other) => one.from - other.from);
}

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

function drawPieces(pieces: readonly Piece[]): string {
  return pieces
    .map(function draw({ controls: [start, ...others] }, index) {
      const move = index === 0 && start ? `M${toPathPoint(start)}` : "";
      return `${move}${others.length > 1 ? "Q" : "L"}${others.map(toPathPoint).join(" ")}`;
    })
    .join("");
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
  const pieces = listPieces(drawnRoute.map(toPoint), drawnLinks, closed);
  return listShownSpans(drawnLinks)
    .map((span) =>
      drawPieces(pieces.flatMap((piece) => clipPiece(piece, span) ?? [])),
    )
    .join("");
}

import type { PearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import {
  countPearlLoopCells,
  getPearlLoopNeighborCell,
  type PearlLoopGrid,
} from "@/games/pearl-loop/puzzle/grid";
import { listPearlLoopThreadDirections } from "@/games/pearl-loop/puzzle/loop";
import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";

/** 枝分かれと端で区切った、1本で描ける糸。`closed` は、最後のマスから最初のマスへ戻り、どのマスでも枝分かれしていないこと。 */
export type ThreadTrail = { cells: readonly number[]; closed: boolean };

/** となり合う2マスの組を、向きによらず同じ文字列にする。 */
export function getLink(one: number, other: number): string {
  return `${Math.min(one, other)}-${Math.max(one, other)}`;
}

export function listThreadTrails(
  grid: PearlLoopGrid,
  edgeStates: PearlLoopEdgeStates,
): ThreadTrail[] {
  const neighborsByCell = Array.from(
    { length: countPearlLoopCells(grid) },
    (_, cell) =>
      listPearlLoopThreadDirections(grid, edgeStates, cell).flatMap(
        (direction) => getPearlLoopNeighborCell(grid, cell, direction) ?? [],
      ),
  );
  const drawnLinks = new Set<string>();

  function followFrom(start: number, next: number): ThreadTrail {
    const cells = [start];
    let previous = start;
    let cell = next;
    for (;;) {
      drawnLinks.add(getLink(previous, cell));
      if (cell === start) {
        return neighborsByCell[start]?.length === 2
          ? { cells, closed: true }
          : { cells: [...cells, start], closed: false };
      }
      cells.push(cell);
      const neighbors = neighborsByCell[cell] ?? [];
      const onward = neighbors.find((neighbor) => neighbor !== previous);
      if (neighbors.length !== 2 || onward === undefined) {
        return { cells, closed: false };
      }
      previous = cell;
      cell = onward;
    }
  }

  function listTrailsFrom(cells: readonly number[]): ThreadTrail[] {
    return cells.flatMap((cell) =>
      (neighborsByCell[cell] ?? []).flatMap((neighbor) =>
        drawnLinks.has(getLink(cell, neighbor))
          ? []
          : [followFrom(cell, neighbor)],
      ),
    );
  }

  function isPassed(cell: number): boolean {
    return neighborsByCell[cell]?.length === 2;
  }

  const cells = [...neighborsByCell.keys()];
  // 端と枝分かれから先にたどり、残った輪だけを、輪の途中のマスからたどる。
  return [
    ...listTrailsFrom(cells.filter((cell) => !isPassed(cell))),
    ...listTrailsFrom(cells.filter(isPassed)),
  ];
}

export function interpolate(
  from: BoardPoint,
  to: BoardPoint,
  ratio: number,
): BoardPoint {
  return {
    x: from.x + (to.x - from.x) * ratio,
    y: from.y + (to.y - from.y) * ratio,
  };
}

export function toPathPoint({ x, y }: BoardPoint): string {
  return `${Number(x.toFixed(4))} ${Number(y.toFixed(4))}`;
}

/** 糸が、曲がるマスの中央の手前から丸く曲がり始める長さ。となりの点までの長さを 1 とする。 */
export const THREAD_CORNER_REACH = 0.24;

/** `points` を順に結ぶ糸。閉じない糸の両端は、となりの点までの長さの `endGap` 倍だけ手前で止める。 */
export function getThreadPath(
  points: readonly BoardPoint[],
  closed: boolean,
  endGap = 0,
): string {
  const [first, second] = points;
  const last = points.at(-1);
  if (first === undefined || second === undefined || last === undefined) {
    return "";
  }

  function bendAt(
    previous: BoardPoint,
    corner: BoardPoint,
    next: BoardPoint,
  ): string {
    const enter = interpolate(corner, previous, THREAD_CORNER_REACH);
    const leave = interpolate(corner, next, THREAD_CORNER_REACH);
    return `L${toPathPoint(enter)}Q${toPathPoint(corner)} ${toPathPoint(leave)}`;
  }

  const bends = points
    .slice(1, -1)
    .map((point, index) =>
      bendAt(points[index] ?? point, point, points[index + 2] ?? point),
    );
  const beforeLast = points.at(-2) ?? last;
  if (!closed) {
    const start = interpolate(first, second, endGap);
    const end = interpolate(last, beforeLast, endGap);
    return `M${toPathPoint(start)}${bends.join("")}L${toPathPoint(end)}`;
  }
  return [
    `M${toPathPoint(interpolate(first, second, 0.5))}`,
    ...bends,
    bendAt(beforeLast, last, first),
    bendAt(last, first, second),
    "Z",
  ].join("");
}

import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  findLoopPuzzleEdgeBetween,
  getLoopPuzzleEdgeDots,
  type LoopPuzzleGrid,
} from "@/games/loop-puzzle/puzzle/grid";
import { listLoopPuzzleLoopEdges } from "@/games/loop-puzzle/puzzle/loop";
import {
  type BoardPoint,
  getDotPoint,
} from "@/games/loop-puzzle/ui/board/board-geometry";

/** 点の間隔を 1 とした、線の太さ。 */
export const LOOP_LINE_WIDTH = 0.15;

/** 点の間隔を 1 とした、完成した輪の線の太さ。 */
export const SOLVED_LOOP_LINE_WIDTH = 0.21;

/** 点の間隔を 1 とした、線が曲がる角の丸みの半径。 */
const CORNER_RADIUS = 0.24;

/**
 * 線の `d` で、点の間隔を何とするか。
 * 1 のように小さくすると、ブラウザが曲がり角の長さを粗く測り、線に沿った動きが線の端に届かずに終わる。
 */
export const LINE_PATH_UNIT = 100;

function formatPathPoint({ x, y }: BoardPoint): string {
  return `${roundForPath(x * LINE_PATH_UNIT)} ${roundForPath(y * LINE_PATH_UNIT)}`;
}

function roundForPath(length: number): number {
  return Math.round(length * 100) / 100;
}

function getPointToward(from: BoardPoint, to: BoardPoint): BoardPoint {
  return {
    x: from.x + Math.sign(to.x - from.x) * CORNER_RADIUS,
    y: from.y + Math.sign(to.y - from.y) * CORNER_RADIUS,
  };
}

/** 直角に曲がる所を丸めた、途切れない1本の `d`。`points` の隣どうしは、縦か横にそろえる。 */
export function createRoundedLinePath(points: readonly BoardPoint[]): string {
  const radius = CORNER_RADIUS * LINE_PATH_UNIT;
  return points
    .map(function createCommand(point, order) {
      const previous = points[order - 1];
      const next = points[order + 1];
      if (previous === undefined) {
        return `M${formatPathPoint(point)}`;
      }
      if (next === undefined) {
        return `L${formatPathPoint(point)}`;
      }
      const turn =
        (point.x - previous.x) * (next.y - point.y) -
        (point.y - previous.y) * (next.x - point.x);
      if (turn === 0) {
        return "";
      }
      const start = formatPathPoint(getPointToward(point, previous));
      const end = formatPathPoint(getPointToward(point, next));
      return `L${start}A${radius} ${radius} 0 0 ${turn > 0 ? 1 : 0} ${end}`;
    })
    .join("");
}

function getMiddle(one: BoardPoint, other: BoardPoint): BoardPoint {
  return { x: (one.x + other.x) / 2, y: (one.y + other.y) / 2 };
}

/** 角の途中で始めも終わりもしないよう、最初の2点の間から1周して閉じる。 */
function createClosedLinePath(points: readonly BoardPoint[]): string {
  const [first, second] = points;
  if (first === undefined || second === undefined) {
    return "";
  }
  const start = getMiddle(first, second);
  return `${createRoundedLinePath([start, ...points.slice(1), first, start])}Z`;
}

/** 引いた線を、端か枝分かれの点まで途切れない1本ずつの `d` にする。 */
export function listLinePaths(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): string[] {
  const neighborDots = new Map<number, number[]>();
  const remainingEdges = new Set<number>();
  for (const [edge, state] of edgeStates.entries()) {
    if (state !== "line") {
      continue;
    }
    remainingEdges.add(edge);
    const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
    neighborDots.set(from, [...(neighborDots.get(from) ?? []), to]);
    neighborDots.set(to, [...(neighborDots.get(to) ?? []), from]);
  }

  function takeEdge(from: number, to: number): boolean {
    const edge = findLoopPuzzleEdgeBetween(grid, from, to);
    return edge !== null && remainingEdges.delete(edge);
  }

  /** `start` から `next` へ進み、端か枝分かれの点か、1周して `start` に着くまで。 */
  function followLine(start: number, next: number): number[] {
    const dots = [start, next];
    let previous = start;
    let current = next;
    while (current !== start) {
      const neighbors = neighborDots.get(current) ?? [];
      const following = neighbors.find((dot) => dot !== previous);
      if (
        neighbors.length !== 2 ||
        following === undefined ||
        !takeEdge(current, following)
      ) {
        break;
      }
      dots.push(following);
      previous = current;
      current = following;
    }
    return dots;
  }

  function listLinesFrom(dot: number): number[][] {
    return (neighborDots.get(dot) ?? []).flatMap((next) =>
      takeEdge(dot, next) ? [followLine(dot, next)] : [],
    );
  }

  const dots = [...neighborDots.keys()];
  const endDots = dots.filter((dot) => neighborDots.get(dot)?.length !== 2);
  const openLines = endDots.flatMap(listLinesFrom);
  const loops = dots.flatMap(listLinesFrom);

  function toPoints(line: readonly number[]): BoardPoint[] {
    return line.map((dot) => getDotPoint(grid, dot));
  }

  return [
    ...openLines.map((line) => createRoundedLinePath(toPoints(line))),
    ...loops.map((loop) => createClosedLinePath(toPoints(loop.slice(0, -1)))),
  ];
}

/** 完成した輪を、`firstEdge` から1周する順。 */
export type LoopTrace = {
  edges: readonly number[];
  /** `edges` の同じ順番の線を通り終えて着く点。 */
  dots: readonly number[];
};

/** `firstEdge` が輪に無ければ、最上段の左の点から始める。 */
export function traceLoop(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  firstEdge: number | null,
): LoopTrace {
  const loopEdges = listLoopPuzzleLoopEdges(grid, edgeStates);
  const firstOrder =
    firstEdge === null ? 0 : Math.max(loopEdges.indexOf(firstEdge), 0);
  const edges = [
    ...loopEdges.slice(firstOrder),
    ...loopEdges.slice(0, firstOrder),
  ];
  const dots = edges.map((edge, order) => {
    const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
    const nextEdge = edges[(order + 1) % edges.length] ?? edge;
    return getLoopPuzzleEdgeDots(grid, nextEdge).includes(from) ? from : to;
  });
  return { edges, dots };
}

/** 輪を、最初の線の真ん中から1周する、閉じた1本の `d`。 */
export function createLoopPath(
  grid: LoopPuzzleGrid,
  { dots }: LoopTrace,
): string {
  const points = dots.map((dot) => getDotPoint(grid, dot));
  return createClosedLinePath([...points.slice(-1), ...points.slice(0, -1)]);
}

/** 輪の中を塗る、閉じた `d`。 */
export function createEnclosurePath(
  grid: LoopPuzzleGrid,
  { dots }: LoopTrace,
): string {
  const points = dots.map((dot) => {
    const { x, y } = getDotPoint(grid, dot);
    return `${x} ${y}`;
  });
  return `M${points.join("L")}Z`;
}

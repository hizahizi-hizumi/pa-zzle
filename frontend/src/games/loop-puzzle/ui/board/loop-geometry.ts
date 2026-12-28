import { playFigureProportions } from "@/components/play-figure-proportions";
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
export const LOOP_LINE_WIDTH = playFigureProportions.drawnLineWidth;

/** 途切れない1本の `d`。`points` の隣どうしは、縦か横にそろえる。 */
function createLinePath(points: readonly BoardPoint[]): string {
  return points
    .map(({ x, y }, order) => `${order === 0 ? "M" : "L"}${x} ${y}`)
    .join("");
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
    ...openLines.map((line) => createLinePath(toPoints(line))),
    ...loops.map((loop) => `${createLinePath(toPoints(loop.slice(0, -1)))}Z`),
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

/** 輪の中を塗る、閉じた `d`。 */
export function createEnclosurePath(
  grid: LoopPuzzleGrid,
  { dots }: LoopTrace,
): string {
  return `${createLinePath(dots.map((dot) => getDotPoint(grid, dot)))}Z`;
}

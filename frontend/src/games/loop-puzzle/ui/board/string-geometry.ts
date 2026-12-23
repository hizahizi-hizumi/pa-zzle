import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  countLoopPuzzleDots,
  getLoopPuzzleEdgeDots,
  type LoopPuzzleGrid,
  listLoopPuzzleDotEdges,
} from "@/games/loop-puzzle/puzzle/grid";
import { listLoopPuzzleLoopEdges } from "@/games/loop-puzzle/puzzle/loop";
import {
  type BoardPoint,
  getDotPoint,
} from "@/games/loop-puzzle/ui/board/board-geometry";

/** ピンの中心から、角でピンの外側に掛かるひもの中心までの長さ。点の間隔を 1 とする。 */
const STRING_WRAP_RADIUS = 0.08;

function listStringEdges(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  dot: number,
): number[] {
  return listLoopPuzzleDotEdges(grid, dot).filter(
    (edge) => edgeStates[edge] === "line",
  );
}

function getDirectionFrom(
  grid: LoopPuzzleGrid,
  dot: number,
  edge: number,
): BoardPoint {
  const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
  const start = getDotPoint(grid, dot);
  const end = getDotPoint(grid, from === dot ? to : from);
  return { x: end.x - start.x, y: end.y - start.y };
}

/** 角で曲がる2本だけに、ピンに掛かる相手の辺がある。まっすぐ通る・途切れる・枝分かれする点では `null`。 */
function findBendPartner(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  dot: number,
  edge: number,
): number | null {
  const edges = listStringEdges(grid, edgeStates, dot);
  const partner = edges.find((other) => other !== edge);
  if (edges.length !== 2 || partner === undefined) {
    return null;
  }
  const direction = getDirectionFrom(grid, dot, edge);
  const partnerDirection = getDirectionFrom(grid, dot, partner);
  const straight = direction.x === -partnerDirection.x;
  return straight ? null : partner;
}

/** 角では、相手の辺と反対の側へずれて、ピンの外側に掛かる。 */
function getStringEnd(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  dot: number,
  edge: number,
): BoardPoint {
  const point = getDotPoint(grid, dot);
  const partner = findBendPartner(grid, edgeStates, dot, edge);
  if (partner === null) {
    return point;
  }
  const { x, y } = getDirectionFrom(grid, dot, partner);
  return {
    x: point.x - x * STRING_WRAP_RADIUS,
    y: point.y - y * STRING_WRAP_RADIUS,
  };
}

/** 辺に沿う線分。線のある辺では、ひもと同じく、曲がる角でピンの外側へずれる。 */
export function getEdgeSegment(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  edge: number,
): { start: BoardPoint; end: BoardPoint } {
  const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
  return edgeStates[edge] === "line"
    ? {
        start: getStringEnd(grid, edgeStates, from, edge),
        end: getStringEnd(grid, edgeStates, to, edge),
      }
    : { start: getDotPoint(grid, from), end: getDotPoint(grid, to) };
}

function listStringSegments(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): { start: BoardPoint; end: BoardPoint }[] {
  return edgeStates.flatMap((state, edge) =>
    state === "line" ? [getEdgeSegment(grid, edgeStates, edge)] : [],
  );
}

function formatPoint({ x, y }: BoardPoint): string {
  return `${Number(x.toFixed(3))} ${Number(y.toFixed(3))}`;
}

function createWrap(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  dot: number,
  edge: number,
  nextEdge: number,
): string {
  const center = getDotPoint(grid, dot);
  const start = getStringEnd(grid, edgeStates, dot, edge);
  const end = getStringEnd(grid, edgeStates, dot, nextEdge);
  const turn =
    (start.x - center.x) * (end.y - center.y) -
    (start.y - center.y) * (end.x - center.x);
  return `A${STRING_WRAP_RADIUS} ${STRING_WRAP_RADIUS} 0 0 ${turn > 0 ? 1 : 0} ${formatPoint(end)}`;
}

/** 盤面にあるひもの全体を、ピンに掛かる曲がりまで含めた1つの `d` にする。 */
export function createStringPath(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): string {
  const segments = listStringSegments(grid, edgeStates).map(
    ({ start, end }) => `M${formatPoint(start)}L${formatPoint(end)}`,
  );
  const wraps = Array.from(
    { length: countLoopPuzzleDots(grid) },
    function createDotWrap(_, dot) {
      const [edge, nextEdge] = listStringEdges(grid, edgeStates, dot);
      if (
        edge === undefined ||
        nextEdge === undefined ||
        findBendPartner(grid, edgeStates, dot, edge) === null
      ) {
        return "";
      }
      const start = getStringEnd(grid, edgeStates, dot, edge);
      return `M${formatPoint(start)}${createWrap(grid, edgeStates, dot, edge, nextEdge)}`;
    },
  );
  return [...segments, ...wraps].join("");
}

function findSharedDot(
  grid: LoopPuzzleGrid,
  edge: number,
  otherEdge: number,
): number {
  const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
  return getLoopPuzzleEdgeDots(grid, otherEdge).includes(from) ? from : to;
}

/** 完成した輪を、`firstEdge` から右回りに1周する、閉じた `d` にする。`firstEdge` が輪に無ければ、最上段の左の点から始める。 */
export function createLoopPath(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  firstEdge: number | null,
): string {
  const loopEdges = listLoopPuzzleLoopEdges(grid, edgeStates);
  const firstOrder =
    firstEdge === null ? 0 : Math.max(loopEdges.indexOf(firstEdge), 0);
  const edges = [
    ...loopEdges.slice(firstOrder),
    ...loopEdges.slice(0, firstOrder),
  ];
  const steps = edges.map(function createStep(edge, order) {
    const nextEdge = edges[(order + 1) % edges.length] ?? edge;
    const dot = findSharedDot(grid, edge, nextEdge);
    const end = getStringEnd(grid, edgeStates, dot, edge);
    const wrap =
      findBendPartner(grid, edgeStates, dot, edge) === null
        ? ""
        : createWrap(grid, edgeStates, dot, edge, nextEdge);
    return `L${formatPoint(end)}${wrap}`;
  });
  const [first] = edges;
  const last = edges.at(-1);
  if (first === undefined || last === undefined) {
    return "";
  }
  const start = getStringEnd(
    grid,
    edgeStates,
    findSharedDot(grid, last, first),
    first,
  );
  return `M${formatPoint(start)}${steps.join("")}Z`;
}

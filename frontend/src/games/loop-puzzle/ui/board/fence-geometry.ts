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

/** 杭の点から見た、柵と、柵の付いた杭の足元。 */
export const FENCE_FOOT = 0.12;

export type FencePost = {
  kind: "post";
  dot: number;
  point: BoardPoint;
  fenced: boolean;
};

export type FenceSection = {
  kind: "section";
  edge: number;
  direction: "across" | "down";
  start: BoardPoint;
  /** 柵が先に付いていた杭の側から板を立てるため、右か下の杭から始めるときに `true`。 */
  fromEnd: boolean;
};

export type FencePiece = FencePost | FenceSection;

function countFenceSections(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  dot: number,
): number {
  return listLoopPuzzleDotEdges(grid, dot).filter(
    (edge) => edgeStates[edge] === "line",
  ).length;
}

/** 奥の段から順に並べる。縦の柵は、上の段の杭と下の段の杭の間に入る。 */
function getDepth(piece: FencePiece): number {
  return piece.kind === "section"
    ? piece.start.y + (piece.direction === "down" ? 0.5 : 0)
    : piece.point.y;
}

/** 杭と柵を、奥から手前へ重ねて描く順に並べる。 */
export function listFencePieces(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): FencePiece[] {
  const sections = edgeStates.flatMap(
    function createSection(state, edge): FenceSection[] {
      if (state !== "line") {
        return [];
      }
      const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
      const start = getDotPoint(grid, from);
      return [
        {
          kind: "section",
          edge,
          direction: start.y === getDotPoint(grid, to).y ? "across" : "down",
          start,
          fromEnd:
            countFenceSections(grid, edgeStates, from) <
            countFenceSections(grid, edgeStates, to),
        },
      ];
    },
  );
  const posts = Array.from(
    { length: countLoopPuzzleDots(grid) },
    (_, dot): FencePost => ({
      kind: "post",
      dot,
      point: getDotPoint(grid, dot),
      fenced: countFenceSections(grid, edgeStates, dot) > 0,
    }),
  );
  return [...sections, ...posts].sort(
    (back, front) => getDepth(back) - getDepth(front),
  );
}

/** 完成した輪を、`firstEdge` から1周する順。 */
export type FenceLoop = {
  edges: readonly number[];
  /** `edges` の同じ順番の柵を通り終えて着く杭。 */
  dots: readonly number[];
};

/** `firstEdge` が輪に無ければ、最上段の左の杭から始める。 */
export function traceFenceLoop(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  firstEdge: number | null,
): FenceLoop {
  const loopEdges = listLoopPuzzleLoopEdges(grid, edgeStates);
  const firstOrder =
    firstEdge === null ? 0 : Math.max(loopEdges.indexOf(firstEdge), 0);
  const edges = [
    ...loopEdges.slice(firstOrder),
    ...loopEdges.slice(0, firstOrder),
  ];
  const dots = edges.map(function findReachedDot(edge, order) {
    const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
    const nextEdge = edges[(order + 1) % edges.length] ?? edge;
    return getLoopPuzzleEdgeDots(grid, nextEdge).includes(from) ? from : to;
  });
  return { edges, dots };
}

/** 輪の中を塗る、閉じた `d`。 */
export function createEnclosurePath(
  grid: LoopPuzzleGrid,
  { dots }: FenceLoop,
): string {
  const points = dots.map(function formatDot(dot) {
    const { x, y } = getDotPoint(grid, dot);
    return `${x} ${y}`;
  });
  return `M${points.join("L")}Z`;
}

/** 柵が草に落とす影の、柵に沿った `d`。 */
export function createFenceShadowPath(pieces: readonly FencePiece[]): string {
  return pieces
    .map(function createSectionShadow(piece) {
      if (piece.kind === "post") {
        return "";
      }
      const { direction, start } = piece;
      return `M${start.x} ${start.y}${direction === "across" ? "h1" : "v1"}`;
    })
    .join("");
}

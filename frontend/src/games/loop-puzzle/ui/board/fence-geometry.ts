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
  getBoardPixelLength,
  getDotPoint,
} from "@/games/loop-puzzle/ui/board/board-geometry";

/** 杭の間隔を 1 とした、柵の寸法。 */
export type FenceSize = {
  /** 杭の板と縦の柵の幅。横の柵の高さも同じにする。 */
  width: number;
  /** 杭の点から見た、横の柵と、柵の付いた杭の足元。 */
  foot: number;
  /** 横の柵の板より少しだけ高い。 */
  postHeight: number;
  outlineWidth: number;
  seamWidth: number;
};

export function getFenceSize(grid: LoopPuzzleGrid): FenceSize {
  const pixel = getBoardPixelLength(grid);
  const width = 0.17 + 1.6 * pixel;
  return {
    width,
    foot: width / 2,
    postHeight: width * 1.12,
    outlineWidth: 1.3 * pixel,
    seamWidth: 1.1 * pixel,
  };
}

/** 板の幅に対する、肩から先端までの高さ。 */
const PEAK_RATIO = 0.3;

/** 足元の中央を原点とした、先のとがった板。`outset` を渡すと、その太さの縁取りの分だけ外へ広げる。 */
export function createFenceBoardPath(
  width: number,
  height: number,
  outset = 0,
): string {
  const side = width / 2 + outset;
  const shoulder = width * PEAK_RATIO - height - outset * 0.4;
  return `M${-side} ${outset}V${shoulder}L0 ${-height - outset * 1.15}L${side} ${shoulder}V${outset}Z`;
}

/** 柵を描く層。下から順に重ね、隣り合う板の縁取りがつながって、柵全体の輪郭だけが残るようにする。 */
export const fenceLayers = ["outline", "face", "seam"] as const;

export type FenceLayer = (typeof fenceLayers)[number];

export type FenceBoard = {
  /** 柵の始まりの杭の点から見た、板の足元の中央。 */
  foot: BoardPoint;
  /** 足元の中央を原点とした、層ごとの `d`。 */
  paths: Readonly<Record<FenceLayer, string>>;
};

const ACROSS_BOARD_COUNT = 4;
const DOWN_BOARD_COUNT = 5;
/** 縦に続く板の間から、下の層の縁取りの色が透けないようにする重なり。 */
const DOWN_BOARD_OVERLAP = 0.04;

/** 杭と杭の間に、横に並べる板。 */
function createAcrossBoards({
  width,
  foot,
  outlineWidth,
}: FenceSize): FenceBoard[] {
  const boardWidth = (1 - width) / ACROSS_BOARD_COUNT;
  const side = boardWidth / 2;
  const shoulder = boardWidth * PEAK_RATIO - width;
  return Array.from({ length: ACROSS_BOARD_COUNT }, (_, order) => {
    const lastSeam =
      order === ACROSS_BOARD_COUNT - 1 ? `M${side} 0V${shoulder}` : "";
    return {
      foot: { x: foot + (order + 0.5) * boardWidth, y: foot },
      paths: {
        outline: createFenceBoardPath(boardWidth, width, outlineWidth),
        face: createFenceBoardPath(boardWidth, width),
        seam: `M${-side} 0V${shoulder}${lastSeam}`,
      },
    };
  });
}

/** 奥から手前へ重ねる板。手前の板の先が、奥の板の上に山形の継ぎ目になって見える。 */
function createDownBoards({
  width,
  foot,
  postHeight,
  outlineWidth,
}: FenceSize): FenceBoard[] {
  const length = 1 / DOWN_BOARD_COUNT;
  const shoulderDepth = width * PEAK_RATIO;

  // 最初の板は奥の杭と同じ所に立て、杭の足元と次の板の間を埋める。
  return Array.from({ length: DOWN_BOARD_COUNT + 1 }, (_, order) => {
    const peak = order * length + foot - postHeight;
    // 立つ途中もとがった板に見えるよう、奥の板の足元を、手前の板の肩の後ろまで延ばす。
    const footY = Math.min(
      peak + shoulderDepth + length + DOWN_BOARD_OVERLAP,
      1,
    );
    const height = footY - peak;
    return {
      foot: { x: 0, y: footY },
      paths: {
        outline: createFenceBoardPath(width, height, outlineWidth),
        face: createFenceBoardPath(width, height),
        seam:
          order === 0
            ? ""
            : `M${-foot} ${shoulderDepth - height}L0 ${-height}L${foot} ${shoulderDepth - height}`,
      },
    };
  });
}

type FenceBoards = Readonly<
  Record<FenceSection["direction"], readonly FenceBoard[]>
>;

export function createFenceBoards(size: FenceSize): FenceBoards {
  return { across: createAcrossBoards(size), down: createDownBoards(size) };
}

type FencePost = {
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

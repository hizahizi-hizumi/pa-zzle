import type { CSSProperties, ReactNode } from "react";
import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  countLoopPuzzleDots,
  findLoopPuzzleEdgeBetween,
  getLoopPuzzleDotAt,
  getLoopPuzzleEdgeDots,
  type LoopPuzzleGrid,
  listLoopPuzzleDotEdges,
} from "@/games/loop-puzzle/puzzle/grid";
import type { LoopPuzzleBoardStatus } from "@/games/loop-puzzle/puzzle/rules";
import {
  BOARD_MARGIN,
  type BoardPoint,
  getCellCenter,
  getDotPoint,
  getEdgeCenter,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import { stateMarkTimingClassName } from "@/games/loop-puzzle/ui/board/state-mark-timing";
import { cn } from "@/lib/utils";

export type WorldFigureProps = {
  board: LoopPuzzleBoard;
  edgeStates: LoopPuzzleEdgeStates;
  status: LoopPuzzleBoardStatus;
  solved: boolean;
};

export type WorldProps = WorldFigureProps & {
  id: string;
  lastChangedEdge: number | null;
  /** 輪を1周する光が着き、中が変わり始めるまでの時間。 */
  closedAtMs: number;
};

export function range(length: number): number[] {
  return Array.from({ length }, (_, index) => index);
}

/** 並べた部品を機械的に見せないための、番号から決まる 0〜1 の値。 */
export function vary(index: number, salt = 0): number {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function listLineEdges(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  dot: number,
): number[] {
  return listLoopPuzzleDotEdges(grid, dot).filter(
    (edge) => edgeStates[edge] === "line",
  );
}

type Chain = { dots: number[]; closed: boolean };

/** 線を、途切れる点と枝分かれする点で区切った、ひと続きの道に分ける。 */
export function listChains(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): Chain[] {
  const visited = new Set<number>();
  const chains: Chain[] = [];
  const dots = range(countLoopPuzzleDots(grid));
  const walk = (start: number, firstEdge: number): Chain => {
    const path = [start];
    let dot = start;
    let edge: number | undefined = firstEdge;
    while (edge !== undefined && !visited.has(edge)) {
      visited.add(edge);
      const [from, to] = getLoopPuzzleEdgeDots(grid, edge);
      dot = from === dot ? to : from;
      path.push(dot);
      const edges = listLineEdges(grid, edgeStates, dot);
      const passed: number = edge;
      edge =
        edges.length === 2 ? edges.find((next) => next !== passed) : undefined;
    }
    const closed = path.length > 3 && path[0] === path.at(-1);
    return { dots: closed ? path.slice(0, -1) : path, closed };
  };
  for (const pass of ["ends", "loops"] as const) {
    for (const dot of dots) {
      const edges = listLineEdges(grid, edgeStates, dot);
      if (pass === "ends" && edges.length === 2) {
        continue;
      }
      for (const edge of edges) {
        if (!visited.has(edge)) {
          chains.push(walk(dot, edge));
        }
      }
    }
  }
  return chains;
}

const format = ({ x, y }: BoardPoint) => `${x.toFixed(3)} ${y.toFixed(3)}`;

function towards(from: BoardPoint, to: BoardPoint, distance: number) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return {
    x: from.x + ((to.x - from.x) / length) * distance,
    y: from.y + ((to.y - from.y) / length) * distance,
  };
}

export function createChainPath(
  grid: LoopPuzzleGrid,
  { dots, closed }: Chain,
  radius: number,
): string {
  const points = dots.map((dot) => getDotPoint(grid, dot));
  const count = points.length;
  const corner = (index: number): string => {
    const point = points[index] as BoardPoint;
    const before = points[(index - 1 + count) % count] as BoardPoint;
    const after = points[(index + 1) % count] as BoardPoint;
    return `L${format(towards(point, before, radius))}Q${format(point)} ${format(towards(point, after, radius))}`;
  };
  if (closed) {
    const [first, second] = points as [BoardPoint, BoardPoint];
    return `M${format(towards(first, second, radius))}${range(count - 1)
      .map((index) => corner(index + 1))
      .join("")}${corner(0)}Z`;
  }
  return `M${format(points[0] as BoardPoint)}${range(Math.max(count - 2, 0))
    .map((index) => corner(index + 1))
    .join("")}L${format(points.at(-1) as BoardPoint)}`;
}

export function createLinesPath(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
  radius: number,
): string {
  return listChains(grid, edgeStates)
    .map((chain) => createChainPath(grid, chain, radius))
    .join("");
}

/** 線が通る点と、そこをまっすぐ通るときの向き。 */
export function describeLinedDots(
  grid: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): Map<number, "across" | "down" | "other"> {
  return new Map(
    range(countLoopPuzzleDots(grid)).flatMap((dot) => {
      const edges = listLineEdges(grid, edgeStates, dot);
      if (edges.length === 0) {
        return [];
      }
      const points = edges.flatMap((edge) =>
        getLoopPuzzleEdgeDots(grid, edge).map((end) => getDotPoint(grid, end)),
      );
      const { x, y } = getDotPoint(grid, dot);
      const shape =
        edges.length !== 2
          ? "other"
          : points.every((point) => point.y === y)
            ? "across"
            : points.every((point) => point.x === x)
              ? "down"
              : "other";
      return [[dot, shape] as const];
    }),
  );
}

export function listEnclosedCells(
  { columns, rows }: LoopPuzzleGrid,
  edgeStates: LoopPuzzleEdgeStates,
): number[] {
  const grid = { columns, rows };
  return range(rows).flatMap((row) => {
    let inside = false;
    return range(columns).flatMap((column) => {
      const top = getLoopPuzzleDotAt(grid, { row, column });
      const bottom = getLoopPuzzleDotAt(grid, { row: row + 1, column });
      const edge =
        top === null || bottom === null
          ? null
          : findLoopPuzzleEdgeBetween(grid, top, bottom);
      if (edge !== null && edgeStates[edge] === "line") {
        inside = !inside;
      }
      return inside ? [row * columns + column] : [];
    });
  });
}

export function getBoardBox({ columns, rows }: LoopPuzzleGrid) {
  return {
    x: -BOARD_MARGIN,
    y: -BOARD_MARGIN,
    width: columns + BOARD_MARGIN * 2,
    height: rows + BOARD_MARGIN * 2,
  };
}

/** 引いたばかりの辺を、つながっている側の点から伸ばして見せる。 */
export function LineReveal({
  id,
  board,
  edgeStates,
}: {
  id: string;
  board: LoopPuzzleBoard;
  edgeStates: LoopPuzzleEdgeStates;
}) {
  return (
    <mask id={id} maskUnits="userSpaceOnUse" {...getBoardBox(board)}>
      {edgeStates.map((state, edge) => {
        if (state !== "line") {
          return null;
        }
        const [from, to] = getLoopPuzzleEdgeDots(board, edge);
        const reversed =
          listLineEdges(board, edgeStates, from).length <
          listLineEdges(board, edgeStates, to).length;
        const start = getDotPoint(board, reversed ? to : from);
        const end = getDotPoint(board, reversed ? from : to);
        return (
          <line
            // biome-ignore lint/suspicious/noArrayIndexKey: 辺の番号が識別になる。
            key={edge}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            pathLength={1}
            strokeDasharray="1 1"
            strokeWidth={0.86}
            strokeLinecap="round"
            stroke="white"
            className="prototype-line"
          />
        );
      })}
    </mask>
  );
}

export function Clues({
  board,
  status,
  solved,
  colors,
  inside,
  emboss,
}: Pick<WorldFigureProps, "board" | "status" | "solved"> & {
  colors: {
    open: string;
    settled: string;
    violation: string;
    onViolation: string;
  };
  /** 完成して地の色が変わる、輪の中の数字。 */
  inside?: { cells: readonly number[]; color: string; changesAtMs: number };
  /** 型押しや焼き印の、下側に出る明るい縁。 */
  emboss?: string;
}) {
  return board.clues.map((clue, cell) => {
    const inspected = status.clueStates[cell] ?? null;
    if (clue === null || inspected === null) {
      return null;
    }
    const state = solved ? "settled" : inspected;
    const insideColor =
      solved && inside?.cells.includes(cell) ? inside.color : null;
    const { x, y } = getCellCenter(board, cell);
    const text = {
      x,
      y: y + 0.187,
      textAnchor: "middle",
      fontSize: 0.52,
    } as const;
    return (
      // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号が識別になる。
      <g key={cell} className="font-sans font-semibold">
        {emboss !== undefined && state === "open" && (
          <text {...text} y={text.y + 0.022} fill={emboss}>
            {clue}
          </text>
        )}
        <text
          {...text}
          data-marked={state === "open" || solved ? undefined : ""}
          className={
            insideColor === null ? stateMarkTimingClassName : "prototype-tint"
          }
          style={
            {
              fill:
                insideColor ??
                (state === "open" ? colors.open : colors.settled),
              "--prototype-before": colors.settled,
              animationDelay: `${inside?.changesAtMs ?? 0}ms`,
            } as CSSProperties
          }
        >
          {clue}
        </text>
        <g
          data-marked={state === "over" ? "" : undefined}
          className={cn(
            stateMarkTimingClassName,
            state === "over" ? "opacity-100" : "opacity-0",
          )}
        >
          <circle cx={x} cy={y} r={0.32} fill={colors.violation} />
          <text {...text} fill={colors.onViolation}>
            {clue}
          </text>
        </g>
      </g>
    );
  });
}

export function Crosses({
  board,
  edgeStates,
  solved,
  children,
}: Pick<WorldFigureProps, "board" | "edgeStates" | "solved"> & {
  children: (edge: number) => ReactNode;
}) {
  if (solved) {
    return null;
  }
  return edgeStates.map((state, edge) => {
    if (state !== "cross") {
      return null;
    }
    const { x, y } = getEdgeCenter(board, edge);
    return (
      <g
        // biome-ignore lint/suspicious/noArrayIndexKey: 辺の番号が識別になる。
        key={edge}
        transform={`translate(${x} ${y})`}
      >
        <g className="prototype-pop">{children(edge)}</g>
      </g>
    );
  });
}

export function Dots({
  board,
  children,
}: {
  board: LoopPuzzleBoard;
  children: (dot: number) => ReactNode;
}) {
  return range(countLoopPuzzleDots(board)).map((dot) => {
    const { x, y } = getDotPoint(board, dot);
    return (
      <g key={dot} transform={`translate(${x} ${y})`}>
        {children(dot)}
      </g>
    );
  });
}

export function BranchingDots({
  board,
  status,
  color,
  core,
}: Pick<WorldFigureProps, "board" | "status"> & {
  color: string;
  core: string;
}) {
  const branching = new Set(status.branchingDots);
  return (
    <Dots board={board}>
      {(dot) => (
        <g
          data-marked={branching.has(dot) ? "" : undefined}
          className={cn(
            stateMarkTimingClassName,
            branching.has(dot) ? "opacity-100" : "opacity-0",
          )}
        >
          <circle r={0.18} fill={color} stroke={core} strokeWidth={0.05} />
          <circle r={0.06} fill={core} />
        </g>
      )}
    </Dots>
  );
}

export const prototypeKeyframes = `
@media (prefers-reduced-motion: no-preference) {
  .prototype-line { animation: prototype-line 170ms cubic-bezier(.3,.7,.3,1) backwards; }
  .prototype-pop { animation: prototype-pop 160ms cubic-bezier(.2,1.6,.4,1) backwards; transform-box: fill-box; transform-origin: center; }
  .prototype-rise { animation: prototype-rise 420ms cubic-bezier(.2,1.5,.4,1) backwards; transform-box: fill-box; transform-origin: 50% 100%; }
  .prototype-fade { animation: prototype-fade 420ms ease-out backwards; }
  .prototype-lift { animation: prototype-lift 520ms cubic-bezier(.2,1.3,.4,1) backwards; }
  .prototype-tint { animation: prototype-tint 300ms ease-out backwards; }
  .prototype-train { animation: prototype-train 3.2s linear infinite; }
}
@keyframes prototype-line { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes prototype-pop { from { transform: scale(.3); opacity: 0; } }
@keyframes prototype-rise { from { transform: scale(0); } }
@keyframes prototype-fade { from { opacity: 0; } }
@keyframes prototype-lift { from { transform: translate(0, .12px); opacity: 0; } 1% { opacity: 1; } }
@keyframes prototype-tint { from { fill: var(--prototype-before); } }
@keyframes prototype-train { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -1; } }
`;

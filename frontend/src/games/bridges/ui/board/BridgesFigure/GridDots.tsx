import { playFigureProportions } from "@/components/play-figure-proportions";
import {
  type BridgesBoard,
  getBridgesNetwork,
} from "@/games/bridges/puzzle/board";
import {
  type BoardView,
  toViewPoint,
} from "@/games/bridges/ui/board/board-geometry";
import { bridgesToneClassNames } from "@/games/bridges/ui/bridges-tone";

/** 島と島の間のマス。 */
function listCellsUnderEdge(board: BridgesBoard, edge: number): number[] {
  const { from, to, orientation } = getBridgesNetwork(board).edges[edge]!;
  const [start, end] = [board.islands[from]!, board.islands[to]!].map(
    ({ row, column }) => row * board.width + column,
  ) as [number, number];
  const step = orientation === "horizontal" ? 1 : board.width;
  return Array.from(
    { length: (end - start) / step - 1 },
    (_, index) => start + (index + 1) * step,
  );
}

type GridDotsProps = { view: BoardView; hiddenUnderEdges: readonly number[] };

export function GridDots({ view, hiddenUnderEdges }: GridDotsProps) {
  const { board } = view;
  const occupied = new Set([
    ...board.islands.map(({ row, column }) => row * board.width + column),
    ...hiddenUnderEdges.flatMap((edge) => listCellsUnderEdge(board, edge)),
  ]);
  return (
    <CellDots
      view={view}
      cells={Array.from(
        { length: board.width * board.height },
        (_, cell) => cell,
      ).filter((cell) => !occupied.has(cell))}
    />
  );
}

type EdgeDotsProps = { view: BoardView; edge: number };

/** 橋を架けると隠れる、島と島の間の点。 */
export function EdgeDots({ view, edge }: EdgeDotsProps) {
  return <CellDots view={view} cells={listCellsUnderEdge(view.board, edge)} />;
}

type CellDotsProps = { view: BoardView; cells: readonly number[] };

function CellDots({ view, cells }: CellDotsProps) {
  const { width } = view.board;
  const dots = cells.map((cell) =>
    toViewPoint(view, {
      x: (cell % width) + 0.5,
      y: Math.floor(cell / width) + 0.5,
    }),
  );
  return (
    <g className={bridgesToneClassNames.gridDot}>
      {dots.map(({ x, y }) => (
        <circle
          key={`${x}:${y}`}
          cx={x}
          cy={y}
          r={playFigureProportions.dotRadius}
        />
      ))}
    </g>
  );
}

import { playFigureProportions } from "@/components/play-figure-proportions";
import { getBridgesNetwork } from "@/games/bridges/puzzle/board";
import {
  type BoardPoint,
  type BoardView,
  toViewPoint,
} from "@/games/bridges/ui/board/board-geometry";
import { bridgesToneClassNames } from "@/games/bridges/ui/bridges-tone";

type GridDotsProps = {
  view: BoardView;
  hiddenUnderEdges: readonly number[];
  hidden: boolean;
};

export function GridDots({ view, hiddenUnderEdges, hidden }: GridDotsProps) {
  const { board } = view;
  const { edges } = getBridgesNetwork(board);
  const occupied = new Set(
    board.islands.map(({ row, column }) => row * board.width + column),
  );
  for (const edge of hiddenUnderEdges) {
    const { from, to, orientation } = edges[edge]!;
    const [start, end] = [board.islands[from]!, board.islands[to]!].map(
      ({ row, column }) => row * board.width + column,
    ) as [number, number];
    const step = orientation === "horizontal" ? 1 : board.width;
    for (let cell = start; cell < end; cell += step) {
      occupied.add(cell);
    }
  }
  const dots: BoardPoint[] = [];
  for (let row = 0; row < board.height; row += 1) {
    for (let column = 0; column < board.width; column += 1) {
      if (!occupied.has(row * board.width + column)) {
        dots.push(toViewPoint(view, { x: column + 0.5, y: row + 0.5 }));
      }
    }
  }
  return (
    <g
      data-clear="vanish"
      className={bridgesToneClassNames.gridDot}
      opacity={hidden ? 0 : 1}
    >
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

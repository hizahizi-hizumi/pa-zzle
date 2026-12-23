import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  getCellCenter,
  getEdgeCenter,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import { placeFlock, type Sheep } from "@/games/loop-puzzle/ui/board/flock";
import { SheepFigure } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure/SheepFigure";

type FlockProps = {
  board: LoopPuzzleBoard;
  edgeStates: LoopPuzzleEdgeStates;
  /** 最後に閉じた柵。羊は、この柵に近い順に入る。 */
  closedEdge: number;
};

export function Flock({ board, edgeStates, closedEdge }: FlockProps) {
  const closedPoint = getEdgeCenter(board, closedEdge);

  function getDistanceFromClosedEdge({ cell }: Sheep): number {
    const { x, y } = getCellCenter(board, cell);
    return Math.hypot(x - closedPoint.x, y - closedPoint.y);
  }

  const flock = placeFlock(board, edgeStates);
  const cellsByArrival = flock
    .toSorted(
      (near, far) =>
        getDistanceFromClosedEdge(near) - getDistanceFromClosedEdge(far),
    )
    .map(({ cell }) => cell);
  return flock.map((sheep) => (
    <SheepFigure
      key={sheep.cell}
      board={board}
      sheep={sheep}
      arrivalOrder={cellsByArrival.indexOf(sheep.cell)}
    />
  ));
}

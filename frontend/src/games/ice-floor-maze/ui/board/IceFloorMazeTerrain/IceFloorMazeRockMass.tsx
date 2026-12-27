import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import type { IceFloorMazeStateCell } from "@/games/ice-floor-maze/puzzle/state";
import { createIceFloorMazeMassPath } from "@/games/ice-floor-maze/ui/board/terrain-paths";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

type IceFloorMazeRockMassProps = {
  board: IceFloorMazeBoard;
  cells: readonly IceFloorMazeStateCell[];
  enclosedOutside: ReadonlySet<number>;
};

export function IceFloorMazeRockMass({
  board,
  cells,
  enclosedOutside,
}: IceFloorMazeRockMassProps) {
  function isRockMassCell(cellIndex: number): boolean {
    return cells[cellIndex] === "rock" || enclosedOutside.has(cellIndex);
  }

  return (
    <path
      d={createIceFloorMazeMassPath(board, isRockMassCell, 0)}
      fill={iceFloorMazeTone.rock}
      stroke={iceFloorMazeTone.rock}
      strokeWidth={0.02}
    />
  );
}

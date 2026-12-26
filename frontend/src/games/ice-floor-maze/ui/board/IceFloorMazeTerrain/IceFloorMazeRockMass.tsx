import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import type { IceFloorMazeStateCell } from "@/games/ice-floor-maze/puzzle/state";
import { createIceFloorMazeMassPath } from "@/games/ice-floor-maze/ui/board/terrain-paths";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

type IceFloorMazeRockMassProps = {
  board: IceFloorMazeBoard;
  cells: readonly IceFloorMazeStateCell[];
  enclosedOutside: ReadonlySet<number>;
};

const MASS_INSET = 0.1;
const MASS_ROUNDING = 0.14;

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
      d={createIceFloorMazeMassPath(board, isRockMassCell, MASS_INSET)}
      fill={iceFloorMazeTone.rock}
      stroke={iceFloorMazeTone.rock}
      strokeWidth={MASS_ROUNDING}
      strokeLinejoin="round"
    />
  );
}

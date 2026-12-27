import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import type { IceFloorMazeStateCell } from "@/games/ice-floor-maze/puzzle/state";
import {
  createIceFloorMazeCellPath,
  createIceFloorMazeWallPath,
} from "@/games/ice-floor-maze/ui/board/terrain-paths";
import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

type IceFloorMazeRockMassProps = {
  board: IceFloorMazeBoard;
  cells: readonly IceFloorMazeStateCell[];
  enclosedOutside: ReadonlySet<number>;
};

const WALL_THICKNESS = 0.1;

/** 駒が止まる岩と、盤面の外周の壁。境目に細いすき間が見えないよう、1つの形にまとめて塗る。 */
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
      data-rock-mass=""
      d={
        createIceFloorMazeCellPath(board, isRockMassCell) +
        createIceFloorMazeWallPath(board, enclosedOutside, WALL_THICKNESS)
      }
      fill={iceFloorMazeTone.stopper}
    />
  );
}

import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import type { IceFloorMazeStateCell } from "@/games/ice-floor-maze/puzzle/state";
import { ICE_FLOOR_MAZE_RAISED } from "@/games/ice-floor-maze/ui/board/cell-shapes";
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
  const palette = iceFloorMazeTone;
  const { bevel, shadow } = ICE_FLOOR_MAZE_RAISED;
  function isRockMassCell(cellIndex: number): boolean {
    return cells[cellIndex] === "rock" || enclosedOutside.has(cellIndex);
  }
  const outline = {
    d: createIceFloorMazeMassPath(board, isRockMassCell, MASS_INSET),
    strokeWidth: MASS_ROUNDING,
    strokeLinejoin: "round",
  } as const;

  return (
    <g>
      <path
        {...outline}
        transform={`translate(${shadow} ${shadow})`}
        fill={palette.shadow}
        stroke={palette.shadow}
      />
      <path
        {...outline}
        transform={`translate(${bevel / 2} ${bevel / 2})`}
        fill={palette.rockShade}
        stroke={palette.rockShade}
      />
      <path
        {...outline}
        transform={`translate(${-bevel / 2} ${-bevel / 2})`}
        fill={palette.rockLit}
        stroke={palette.rockLit}
      />
      <path
        d={createIceFloorMazeMassPath(
          board,
          isRockMassCell,
          MASS_INSET + bevel / 2,
        )}
        fill={palette.rock}
        stroke={palette.rock}
        strokeWidth={MASS_ROUNDING}
        strokeLinejoin="round"
      />
    </g>
  );
}

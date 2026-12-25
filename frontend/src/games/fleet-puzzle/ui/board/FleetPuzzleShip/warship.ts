import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { isWholeFleetPuzzleShip } from "@/games/fleet-puzzle/puzzle/ships";

type Warship = {
  /** 舳先のある、左端か上端のマス。 */
  bowCellIndex: number;
  length: number;
  vertical: boolean;
};

/**
 * 両端のそろった、まっすぐな船。1マスの船は、マスごとの絵だけで艦になるので含めない。
 * 曲がった船と、見えている途中のマスで切れていて先へ続く船は `null`。
 * `cellIndices` は、左上から並べた1隻のマス。
 */
export function readWarship(
  { cells }: Pick<FleetPuzzleBoardView, "cells">,
  cellIndices: readonly number[],
): Warship | null {
  const [bowCellIndex = 0] = cellIndices;
  const shapes = cellIndices.map((cellIndex) => cells[cellIndex]?.ship?.shape);
  if (cellIndices.length === 1 || !isWholeFleetPuzzleShip(shapes)) {
    return null;
  }
  return {
    bowCellIndex,
    length: cellIndices.length,
    vertical: shapes[0] === "top",
  };
}

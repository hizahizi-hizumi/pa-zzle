import { listNurikabeNeighbors } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";

export type ClosedIsland = {
  clueCell: number;
  /** 数字のマスから近い順。`step` は、数字のマスから庭の中を進むマスの数。 */
  cells: readonly { cellIndex: number; step: number }[];
};

export function listClosedIslands(
  width: number,
  height: number,
  cells: readonly NurikabeCellView[],
): ClosedIsland[] {
  return cells.flatMap((view, clueCell) => {
    if (view.clue === null || !view.closesIsland) {
      return [];
    }
    const steps = new Map([[clueCell, 0]]);
    for (const [cellIndex, step] of steps) {
      for (const neighbor of listNurikabeNeighbors(width, height, cellIndex)) {
        if (cells[neighbor]?.cell !== "sea" && !steps.has(neighbor)) {
          steps.set(neighbor, step + 1);
        }
      }
    }
    return [
      {
        clueCell,
        cells: Array.from(steps, ([cellIndex, step]) => ({ cellIndex, step })),
      },
    ];
  });
}

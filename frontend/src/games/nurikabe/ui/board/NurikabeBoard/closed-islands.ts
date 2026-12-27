import { listNurikabeNeighbors } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";

/** 囲み終えた庭の、数字のマスも含めたすべてのマス。 */
export function findClosedIslandCells(
  width: number,
  height: number,
  cells: readonly NurikabeCellView[],
): ReadonlySet<number> {
  const closedCells = new Set(
    cells.flatMap(({ clue, closesIsland }, cellIndex) =>
      clue !== null && closesIsland ? [cellIndex] : [],
    ),
  );
  for (const cellIndex of closedCells) {
    for (const neighbor of listNurikabeNeighbors(width, height, cellIndex)) {
      if (cells[neighbor]?.cell !== "sea") {
        closedCells.add(neighbor);
      }
    }
  }
  return closedCells;
}

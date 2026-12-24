import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { listFleetPuzzleConnectedShipCells } from "@/games/fleet-puzzle/puzzle/ships";

/** 隣り合う船のマスを、左上から見つかる順に、1隻ずつのまとまりにする。 */
export function listShipGroups({
  size,
  cells,
}: Pick<FleetPuzzleBoardView, "size" | "cells">): number[][] {
  const marks = cells.map(({ mark }) => mark);
  const grouped = new Set<number>();
  return marks.flatMap(function collectGroup(mark, startIndex) {
    if (mark !== "ship" || grouped.has(startIndex)) {
      return [];
    }
    const group = listFleetPuzzleConnectedShipCells(size, marks, startIndex);
    for (const cellIndex of group) {
      grouped.add(cellIndex);
    }
    return [group];
  });
}

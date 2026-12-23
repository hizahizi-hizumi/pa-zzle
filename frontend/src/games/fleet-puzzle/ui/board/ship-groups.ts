import {
  type FleetPuzzleDirection,
  getFleetPuzzleNeighborCell,
} from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";

/** 隣り合う船のマスを、左上から見つかる順に、1隻ずつのまとまりにする。 */
export function listShipGroups({
  size,
  cells,
}: Pick<FleetPuzzleBoardView, "size" | "cells">): number[][] {
  const grouped = new Set<number>();
  return cells.flatMap(function collectGroup({ ship }, startIndex) {
    if (ship === null || grouped.has(startIndex)) {
      return [];
    }
    const group = new Set([startIndex]);
    // 走査の途中で足したマスも、続けて走査される。
    for (const cellIndex of group) {
      const sides: readonly FleetPuzzleDirection[] =
        cells[cellIndex]?.ship?.connectedSides ?? [];
      for (const side of sides) {
        const neighbor = getFleetPuzzleNeighborCell(size, cellIndex, side);
        if (neighbor !== null) {
          group.add(neighbor);
        }
      }
    }
    for (const cellIndex of group) {
      grouped.add(cellIndex);
    }
    return [[...group].sort((left, right) => left - right)];
  });
}

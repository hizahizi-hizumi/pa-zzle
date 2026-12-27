import {
  isTentsGroundCell,
  type TentsBoard,
  type TentsPlacement,
  type TentsPlacements,
} from "@/games/tents/puzzle/board";

export type TentsCycleDirection = "forward" | "backward";

const cycleOrder = [
  null,
  "tent",
  "grass",
] as const satisfies readonly TentsPlacement[];

export function getNextTentsPlacement(
  placement: TentsPlacement,
  direction: TentsCycleDirection,
): TentsPlacement {
  const step = direction === "forward" ? 1 : cycleOrder.length - 1;
  const nextPosition =
    (cycleOrder.indexOf(placement) + step) % cycleOrder.length;
  return cycleOrder[nextPosition] ?? null;
}

export function placeTentsPlacement(
  board: TentsBoard,
  placements: TentsPlacements,
  cellIndex: number,
  placement: TentsPlacement,
): TentsPlacements {
  const current = placements[cellIndex];
  if (
    current === undefined ||
    current === placement ||
    !isTentsGroundCell(board, cellIndex)
  ) {
    return placements;
  }

  const next = [...placements];
  next[cellIndex] = placement;
  return next;
}

/** なぞったマスのうち、空き地だけを張らない印にする。木・テント・張らない印のマスは変えない。 */
export function growTentsGrass(
  board: TentsBoard,
  placements: TentsPlacements,
  sweptCellIndices: readonly number[],
): TentsPlacements {
  return sweptCellIndices.reduce<TentsPlacements>(
    (current, cellIndex) =>
      current[cellIndex] === null
        ? placeTentsPlacement(board, current, cellIndex, "grass")
        : current,
    placements,
  );
}

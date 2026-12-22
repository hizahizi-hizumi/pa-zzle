import {
  isLightUpWhiteCell,
  type LightUpBoard,
  type LightUpPlacement,
  type LightUpPlacements,
} from "@/games/light-up/puzzle/board";

export type LightUpCycleDirection = "forward" | "backward";

const cycleOrder = [
  null,
  "bulb",
  "mark",
] as const satisfies readonly LightUpPlacement[];

export function getNextLightUpPlacement(
  placement: LightUpPlacement,
  direction: LightUpCycleDirection,
): LightUpPlacement {
  const step = direction === "forward" ? 1 : cycleOrder.length - 1;
  const nextPosition =
    (cycleOrder.indexOf(placement) + step) % cycleOrder.length;
  return cycleOrder[nextPosition] ?? null;
}

export function placeLightUpPlacement(
  board: LightUpBoard,
  placements: LightUpPlacements,
  cellIndex: number,
  placement: LightUpPlacement,
): LightUpPlacements {
  const current = placements[cellIndex];
  if (
    current === undefined ||
    current === placement ||
    !isLightUpWhiteCell(board, cellIndex)
  ) {
    return placements;
  }

  const next = [...placements];
  next[cellIndex] = placement;
  return next;
}

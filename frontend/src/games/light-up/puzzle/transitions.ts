import {
  isLightUpWhiteCell,
  type LightUpBoard,
  type LightUpPlacement,
  type LightUpPlacements,
} from "@/games/light-up/puzzle/board";

export type LightUpCycleDirection = "forward" | "backward";

/** マスを押すたびに 空白 → 電球 → 印 → 空白 と回す。印を付けない人は、どの電球も1回で置ける。 */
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

/** 黒いマス・盤面の外・同じものを置くときは、受け取った置き方をそのまま返す。 */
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

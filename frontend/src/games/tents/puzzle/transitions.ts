import type { PressButton } from "@/games/press-button";
import {
  isTentsGroundCell,
  type TentsBoard,
  type TentsPlacement,
  type TentsPlacements,
} from "@/games/tents/puzzle/board";

export type TentsInputMode = "tent" | "grass";

export function getNextTentsPlacement(
  placement: TentsPlacement,
  button: PressButton,
  inputMode: TentsInputMode = "tent",
): TentsPlacement {
  if (inputMode === "grass") {
    return placement === "grass" ? null : "grass";
  }
  if (placement !== null) {
    return null;
  }
  return button === "primary" ? "tent" : "grass";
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

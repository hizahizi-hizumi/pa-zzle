import {
  isLightUpWhiteCell,
  type LightUpBoard,
  type LightUpPlacement,
  type LightUpPlacements,
} from "@/games/light-up/puzzle/board";
import type { PressButton } from "@/games/press-button";

export type LightUpInputMode = "bulb" | "mark";

export function getNextLightUpPlacement(
  placement: LightUpPlacement,
  button: PressButton,
  inputMode: LightUpInputMode = "bulb",
): LightUpPlacement {
  if (inputMode === "mark") {
    return placement === "mark" ? null : "mark";
  }
  if (placement !== null) {
    return null;
  }
  return button === "primary" ? "bulb" : "mark";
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

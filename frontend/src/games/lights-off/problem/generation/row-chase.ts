import type {
  LightsOffBoard,
  LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import { pressLightsOffCell } from "@/games/lights-off/puzzle/transitions";

/** 点いている明かりのすぐ下のマスを、上の段から順に1回ずつ押した結果。形を読まなくてもできる押し方。 */
export function chaseLightsOffRows(
  board: LightsOffBoard,
  initialLights: LightsOffCellFlags,
): { lights: LightsOffCellFlags; pressedCells: readonly number[] } {
  const { size } = board;
  const pressedCells: number[] = [];
  let lights = initialLights;
  for (let cellIndex = 0; cellIndex < size * (size - 1); cellIndex += 1) {
    if (lights[cellIndex]) {
      pressedCells.push(cellIndex + size);
      lights = pressLightsOffCell(board, lights, cellIndex + size);
    }
  }
  return { lights, pressedCells };
}

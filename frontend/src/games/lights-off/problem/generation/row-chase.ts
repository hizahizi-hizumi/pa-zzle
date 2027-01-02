import {
  type CellSet,
  hasCell,
} from "@/games/lights-off/problem/generation/cell-set";
import { listOrientations } from "@/games/lights-off/problem/generation/symmetry";
import {
  createEmptyLightsOffCellFlags,
  isLightsOffPressableCell,
  type LightsOffBoard,
  type LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import { areAllLightsOff } from "@/games/lights-off/puzzle/rules";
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
    if (
      lights[cellIndex] &&
      isLightsOffPressableCell(board, cellIndex + size)
    ) {
      pressedCells.push(cellIndex + size);
      lights = pressLightsOffCell(board, lights, cellIndex + size);
    }
  }
  return { lights, pressedCells };
}

/** 四角い盤の、回転・裏返しの8通りごとの、上の段から1回追うだけで消えるか。並びは `listOrientations` と同じ。 */
export function listRowChaseClears(size: number, lights: CellSet): boolean[] {
  const board = { size, holeCellIndices: [] };
  return listOrientations(size, lights).map((orientation) => {
    const initialLights = createEmptyLightsOffCellFlags(board).map(
      (_, cellIndex) => hasCell(orientation, cellIndex),
    );
    return areAllLightsOff(chaseLightsOffRows(board, initialLights).lights);
  });
}

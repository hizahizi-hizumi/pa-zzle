import {
  getLightsOffCellPosition,
  isLightsOffPressableCell,
  type LightsOffBoard,
  type LightsOffCellFlags,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";

const affectedOffsets = [
  { row: 0, column: 0 },
  { row: -1, column: 0 },
  { row: 0, column: -1 },
  { row: 0, column: 1 },
  { row: 1, column: 0 },
] as const;

/** 押すと明かりが入れ替わるマス。押せないマスでは空。 */
export function listLightsOffAffectedCells(
  board: LightsOffBoard,
  cellIndex: number,
): number[] {
  if (!isLightsOffPressableCell(board, cellIndex)) {
    return [];
  }
  const { row, column } = getLightsOffCellPosition(board.size, cellIndex);
  return affectedOffsets.flatMap((offset) => {
    const affectedRow = row + offset.row;
    const affectedColumn = column + offset.column;
    const affectedCellIndex = affectedRow * board.size + affectedColumn;
    return affectedRow >= 0 &&
      affectedRow < board.size &&
      affectedColumn >= 0 &&
      affectedColumn < board.size &&
      isLightsOffPressableCell(board, affectedCellIndex)
      ? [affectedCellIndex]
      : [];
  });
}

/** `presses` は、奇数回押したマス。押せないマスでは、渡された `presses` をそのまま返す。 */
export function toggleLightsOffPress(
  board: LightsOffBoard,
  presses: LightsOffCellFlags,
  cellIndex: number,
): LightsOffCellFlags {
  return isLightsOffPressableCell(board, cellIndex)
    ? presses.map((pressed, index) =>
        index === cellIndex ? !pressed : pressed,
      )
    : presses;
}

/** `initialLights` の盤で `presses` のマスを1回ずつ押した後の明かり。 */
export function applyLightsOffPresses(
  board: LightsOffBoard,
  initialLights: LightsOffCellFlags,
  presses: LightsOffCellFlags,
): LightsOffCellFlags {
  const lights = [...initialLights];
  for (const pressedCellIndex of listFlaggedLightsOffCells(presses)) {
    for (const cellIndex of listLightsOffAffectedCells(
      board,
      pressedCellIndex,
    )) {
      lights[cellIndex] = !lights[cellIndex];
    }
  }
  return lights;
}

export function areAllLightsOff(lights: LightsOffCellFlags): boolean {
  return !lights.includes(true);
}

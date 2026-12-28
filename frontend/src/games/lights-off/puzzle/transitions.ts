import {
  isLightsOffPressableCell,
  type LightsOffBoard,
  type LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";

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

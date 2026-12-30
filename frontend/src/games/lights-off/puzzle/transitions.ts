import type {
  LightsOffBoard,
  LightsOffCellFlags,
} from "@/games/lights-off/puzzle/board";
import { listLightsOffAffectedCells } from "@/games/lights-off/puzzle/rules";

/** 盤の外のマスでは、渡された `lights` をそのまま返す。 */
export function pressLightsOffCell(
  board: LightsOffBoard,
  lights: LightsOffCellFlags,
  cellIndex: number,
): LightsOffCellFlags {
  const affectedCells = listLightsOffAffectedCells(board, cellIndex);
  return affectedCells.length === 0
    ? lights
    : lights.map((lit, index) => lit !== affectedCells.includes(index));
}

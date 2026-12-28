import {
  getLightsOffCellPosition,
  type LightsOffBoard,
} from "@/games/lights-off/puzzle/board";

export type LightsOffArrowKeyMove = {
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
  rowOffset: number;
  columnOffset: number;
};

export const lightsOffArrowKeys: readonly LightsOffArrowKeyMove[] = [
  { key: "ArrowUp", rowOffset: -1, columnOffset: 0 },
  { key: "ArrowDown", rowOffset: 1, columnOffset: 0 },
  { key: "ArrowLeft", rowOffset: 0, columnOffset: -1 },
  { key: "ArrowRight", rowOffset: 0, columnOffset: 1 },
];

/** 盤の端では動かない。 */
export function findNextLightsOffCell(
  { size }: LightsOffBoard,
  cellIndex: number,
  { rowOffset, columnOffset }: LightsOffArrowKeyMove,
): number {
  const position = getLightsOffCellPosition(size, cellIndex);
  const row = position.row + rowOffset;
  const column = position.column + columnOffset;
  return row < 0 || row >= size || column < 0 || column >= size
    ? cellIndex
    : row * size + column;
}

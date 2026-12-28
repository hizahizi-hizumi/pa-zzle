import {
  getLightsOffCellPosition,
  isLightsOffHole,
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

/** 穴は飛び越える。その向きに押せるマスが無ければ動かない。 */
export function findNextLightsOffCell(
  board: LightsOffBoard,
  cellIndex: number,
  { rowOffset, columnOffset }: LightsOffArrowKeyMove,
): number {
  const { size } = board;
  let { row, column } = getLightsOffCellPosition(size, cellIndex);
  for (;;) {
    row += rowOffset;
    column += columnOffset;
    if (row < 0 || row >= size || column < 0 || column >= size) {
      return cellIndex;
    }
    const nextCellIndex = row * size + column;
    if (!isLightsOffHole(board, nextCellIndex)) {
      return nextCellIndex;
    }
  }
}

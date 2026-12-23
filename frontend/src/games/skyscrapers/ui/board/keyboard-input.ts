import { getSkyscrapersCellPosition } from "@/games/skyscrapers/puzzle/board";

export type SkyscrapersArrowKeyMove = {
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
  rowOffset: number;
  columnOffset: number;
};

/** 遊び方のキーの表にも、この並びのまま出る。 */
export const skyscrapersArrowKeys: readonly SkyscrapersArrowKeyMove[] = [
  { key: "ArrowUp", rowOffset: -1, columnOffset: 0 },
  { key: "ArrowDown", rowOffset: 1, columnOffset: 0 },
  { key: "ArrowLeft", rowOffset: 0, columnOffset: -1 },
  { key: "ArrowRight", rowOffset: 0, columnOffset: 1 },
];

/** 遊び方のキーの表にも、この並びのまま出る。 */
export const skyscrapersClearKeys: readonly string[] = ["Delete", "Backspace"];

export const SKYSCRAPERS_MEMO_KEY = "m";

export type SkyscrapersKeyCommand =
  | { type: "select"; cellIndex: number }
  | { type: "height"; height: number }
  | { type: "clear" }
  | { type: "toggle-memo" };

function clampToBoard(size: number, index: number): number {
  return Math.min(size - 1, Math.max(0, index));
}

export function getSkyscrapersKeyCommand(
  key: string,
  size: number,
  selectedCellIndex: number | null,
): SkyscrapersKeyCommand | null {
  const move = skyscrapersArrowKeys.find((arrow) => arrow.key === key);
  if (move) {
    if (selectedCellIndex === null) {
      return { type: "select", cellIndex: 0 };
    }
    const { row, column } = getSkyscrapersCellPosition(size, selectedCellIndex);
    const nextRow = clampToBoard(size, row + move.rowOffset);
    const nextColumn = clampToBoard(size, column + move.columnOffset);
    return { type: "select", cellIndex: nextRow * size + nextColumn };
  }
  if (skyscrapersClearKeys.includes(key)) {
    return { type: "clear" };
  }
  if (key.toLowerCase() === SKYSCRAPERS_MEMO_KEY) {
    return { type: "toggle-memo" };
  }
  const height = Number(key);
  return /^[1-9]$/.test(key) && height <= size
    ? { type: "height", height }
    : null;
}

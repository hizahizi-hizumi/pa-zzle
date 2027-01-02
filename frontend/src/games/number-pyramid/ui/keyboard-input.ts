import {
  getNumberPyramidCellIndex,
  getNumberPyramidCellPosition,
  type NumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";
import {
  NUMBER_PYRAMID_DIGITS,
  type NumberPyramidDigit,
} from "@/games/number-pyramid/puzzle/number-entry";

export type NumberPyramidArrowKeyMove = {
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";
  rowOffset: number;
  columnOffset: number;
};

/** 上は右上のマス、下は左下のマスへ移る。上へ移ってから下へ移ると、元のマスに戻る。 */
export const numberPyramidArrowKeys: readonly NumberPyramidArrowKeyMove[] = [
  { key: "ArrowUp", rowOffset: 1, columnOffset: 0 },
  { key: "ArrowDown", rowOffset: -1, columnOffset: 0 },
  { key: "ArrowLeft", rowOffset: 0, columnOffset: -1 },
  { key: "ArrowRight", rowOffset: 0, columnOffset: 1 },
];

export const numberPyramidEraseKeys: readonly string[] = [
  "Backspace",
  "Delete",
];

export const NUMBER_PYRAMID_MEMO_KEY = "m";

export const NUMBER_PYRAMID_UNDO_KEY = "z";

function clamp(value: number, maximum: number): number {
  return Math.min(maximum, Math.max(0, value));
}

/** 矢印キーでなければ `null`。まだどこも選んでいなければ、下の段から数えて最初の空きへ移る。 */
export function moveNumberPyramidCellByKey(
  key: string,
  { baseSize, cells: clues }: NumberPyramidBoard,
  selectedCellIndex: number | null,
): number | null {
  const move = numberPyramidArrowKeys.find((arrow) => arrow.key === key);
  if (!move) {
    return null;
  }
  if (selectedCellIndex === null) {
    return clues.indexOf(null);
  }
  const { row, column } = getNumberPyramidCellPosition(
    baseSize,
    selectedCellIndex,
  );
  const nextRow = clamp(row + move.rowOffset, baseSize - 1);
  return getNumberPyramidCellIndex(baseSize, {
    row: nextRow,
    column: clamp(column + move.columnOffset, baseSize - 1 - nextRow),
  });
}

export type NumberPyramidKeyCommand =
  | { type: "digit"; digit: NumberPyramidDigit }
  | { type: "erase" }
  | { type: "toggle-memo" }
  | { type: "undo" };

export function getNumberPyramidKeyCommand({
  key,
  ctrlKey,
  metaKey,
  altKey,
  shiftKey,
}: Pick<
  KeyboardEvent,
  "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey"
>): NumberPyramidKeyCommand | null {
  if (altKey || shiftKey) {
    return null;
  }
  if (ctrlKey || metaKey) {
    return key.toLowerCase() === NUMBER_PYRAMID_UNDO_KEY
      ? { type: "undo" }
      : null;
  }
  if (numberPyramidEraseKeys.includes(key)) {
    return { type: "erase" };
  }
  if (key.toLowerCase() === NUMBER_PYRAMID_MEMO_KEY) {
    return { type: "toggle-memo" };
  }
  const digit = NUMBER_PYRAMID_DIGITS.find(
    (candidate) => String(candidate) === key,
  );
  return digit === undefined ? null : { type: "digit", digit };
}

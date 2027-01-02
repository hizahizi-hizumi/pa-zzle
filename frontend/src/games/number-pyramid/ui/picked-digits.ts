import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import type { NumberPyramidMemo } from "@/games/number-pyramid/puzzle/state";
import type { NumberPyramidInputMode } from "@/games/number-pyramid/session/session";

type NumberPyramidPickedDigitsInput = {
  board: NumberPyramidBoard;
  memos: readonly NumberPyramidMemo[];
  inputMode: NumberPyramidInputMode;
  selectedCellIndex: number | null;
};

/** 上の段の数は何桁かのつながりなので、押した数字を示すのは、1桁で決まる下の段と、そのメモだけにする。 */
export function listNumberPyramidPickedDigits({
  board,
  memos,
  inputMode,
  selectedCellIndex,
}: NumberPyramidPickedDigitsInput): readonly number[] {
  if (selectedCellIndex === null || selectedCellIndex >= board.baseSize) {
    return [];
  }
  if (inputMode === "memo") {
    return memos[selectedCellIndex]?.numbers ?? [];
  }
  const value = board.cells[selectedCellIndex] ?? null;
  return value === null ? [] : [value];
}

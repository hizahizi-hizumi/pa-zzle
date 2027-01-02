import type { NumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";

/** `sum` は足し算で埋まった数。 */
export type NumberPyramidNumberSource = "clue" | "entered" | "sum";

export function getNumberPyramidNumberSource(
  clues: NumberPyramidBoard,
  sumCellIndices: readonly number[],
  cellIndex: number,
): NumberPyramidNumberSource {
  if (clues.cells[cellIndex] !== null) {
    return "clue";
  }
  return sumCellIndices.includes(cellIndex) ? "sum" : "entered";
}

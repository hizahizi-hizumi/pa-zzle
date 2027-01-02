import type { NumberPyramidCandidate } from "@/games/number-pyramid/problem/generation/candidate";
import {
  getNumberPyramidCellIndex,
  getNumberPyramidCellPosition,
  type NumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";

function mirrorCellIndex(baseSize: number, cellIndex: number): number {
  const { row, column } = getNumberPyramidCellPosition(baseSize, cellIndex);
  return getNumberPyramidCellIndex(baseSize, {
    row,
    column: baseSize - 1 - row - column,
  });
}

export function mirrorNumberPyramidBoard({
  baseSize,
  cells,
}: NumberPyramidBoard): NumberPyramidBoard {
  return {
    baseSize,
    cells: cells.map(
      (_, cellIndex) => cells[mirrorCellIndex(baseSize, cellIndex)] ?? null,
    ),
  };
}

/** 左右を裏返したマスの番号を、小さい順に返す。 */
export function mirrorNumberPyramidCells(
  baseSize: number,
  cellIndices: readonly number[],
): number[] {
  return cellIndices
    .map((cellIndex) => mirrorCellIndex(baseSize, cellIndex))
    .sort((left, right) => left - right);
}

export function mirrorNumberPyramidCandidate({
  baseValues,
  clueCellIndices,
}: NumberPyramidCandidate): NumberPyramidCandidate {
  return {
    baseValues: baseValues.toReversed(),
    clueCellIndices: mirrorNumberPyramidCells(
      baseValues.length,
      clueCellIndices,
    ),
  };
}

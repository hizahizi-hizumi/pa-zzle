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

/** 問題集の記法。下の段の答えの数字と、最初から見せるマスの番号を `:` でつなぐ。 */
export function encodeNumberPyramidCandidate({
  baseValues,
  clueCellIndices,
}: NumberPyramidCandidate): string {
  return `${baseValues.join("")}:${clueCellIndices.join(",")}`;
}

/** 左右を裏返すと重なる問題は、同じ値になる。 */
export function getNumberPyramidSymmetryKey(
  candidate: NumberPyramidCandidate,
): string {
  const { baseValues, clueCellIndices } = candidate;
  const mirrored = {
    baseValues: baseValues.toReversed(),
    clueCellIndices: clueCellIndices
      .map((cellIndex) => mirrorCellIndex(baseValues.length, cellIndex))
      .sort((left, right) => left - right),
  };
  return [candidate, mirrored].map(encodeNumberPyramidCandidate).sort()[0]!;
}

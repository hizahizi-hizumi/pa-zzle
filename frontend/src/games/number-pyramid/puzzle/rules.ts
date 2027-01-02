import {
  getNumberPyramidCellPosition,
  listNumberPyramidSums,
  type NumberPyramidBoard,
  type NumberPyramidSum,
} from "@/games/number-pyramid/puzzle/board";
import { isPartialNumberPyramidNumber } from "@/games/number-pyramid/puzzle/number-entry";

export type NumberPyramidViolations = {
  mismatchedSums: readonly NumberPyramidSum[];
  repeatedBaseCellIndices: readonly number[];
};

function isPartialCell(
  { baseSize, cells }: NumberPyramidBoard,
  cellIndex: number,
): boolean {
  const value = cells[cellIndex] ?? null;
  return (
    value !== null &&
    isPartialNumberPyramidNumber(
      getNumberPyramidCellPosition(baseSize, cellIndex).row,
      value,
    )
  );
}

/**
 * 答えとは照合せず、今の盤面だけから分かる、決まりに反した所を返す。
 * `writingCellIndex` は今書いているマス。正しい数を打つ途中で反したことにしないよう、桁が足りない間は調べない。
 */
export function findNumberPyramidViolations(
  board: NumberPyramidBoard,
  writingCellIndex: number | null,
): NumberPyramidViolations {
  const { baseSize, cells } = board;
  const ignoredCellIndex =
    writingCellIndex !== null && isPartialCell(board, writingCellIndex)
      ? writingCellIndex
      : null;

  const mismatchedSums = listNumberPyramidSums(baseSize).filter(
    ({ totalCellIndex, addendCellIndices: [left, right] }) => {
      if ([totalCellIndex, left, right].some((c) => c === ignoredCellIndex)) {
        return false;
      }
      const total = cells[totalCellIndex] ?? null;
      const leftValue = cells[left] ?? null;
      const rightValue = cells[right] ?? null;
      return (
        total !== null &&
        leftValue !== null &&
        rightValue !== null &&
        leftValue + rightValue !== total
      );
    },
  );

  const baseCells = cells.slice(0, baseSize);
  const repeatedBaseCellIndices = baseCells.flatMap((value, cellIndex) =>
    value !== null &&
    baseCells.some(
      (other, otherIndex) => otherIndex !== cellIndex && other === value,
    )
      ? [cellIndex]
      : [],
  );

  return { mismatchedSums, repeatedBaseCellIndices };
}

export function listNumberPyramidViolatingCells({
  mismatchedSums,
  repeatedBaseCellIndices,
}: NumberPyramidViolations): ReadonlySet<number> {
  return new Set([
    ...repeatedBaseCellIndices,
    ...mismatchedSums.flatMap(({ totalCellIndex, addendCellIndices }) => [
      totalCellIndex,
      ...addendCellIndices,
    ]),
  ]);
}

export function isNumberPyramidSolved(board: NumberPyramidBoard): boolean {
  return (
    board.cells.every((cell) => cell !== null) &&
    listNumberPyramidViolatingCells(findNumberPyramidViolations(board, null))
      .size === 0
  );
}

/**
 * 下の段が全部入っていれば、上の段の空きを、すぐ下の2マスを足した数で下から埋める。
 * もう入っている数は、足し算が合わなくても変えない。桁の足りない数からは足さない。
 */
export function fillNumberPyramidSums(
  board: NumberPyramidBoard,
): NumberPyramidBoard {
  const { baseSize } = board;
  if (board.cells.slice(0, baseSize).some((cell) => cell === null)) {
    return board;
  }
  const cells = [...board.cells];
  for (const { totalCellIndex, addendCellIndices } of listNumberPyramidSums(
    baseSize,
  )) {
    const [left, right] = addendCellIndices.map(
      (cellIndex) => cells[cellIndex] ?? null,
    );
    if (
      cells[totalCellIndex] === null &&
      left != null &&
      right != null &&
      !addendCellIndices.some((cellIndex) =>
        isPartialCell({ baseSize, cells }, cellIndex),
      )
    ) {
      cells[totalCellIndex] = left + right;
    }
  }
  return { baseSize, cells };
}

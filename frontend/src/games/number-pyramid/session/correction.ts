import { getNumberPyramidCellPosition } from "@/games/number-pyramid/puzzle/board";
import { isPartialNumberPyramidNumber } from "@/games/number-pyramid/puzzle/number-entry";
import type { NumberPyramidState } from "@/games/number-pyramid/puzzle/state";

/**
 * 決めた数を、後で消すか変えた回数。続けて消したり変えたりした数は、まとめて1回と数え、
 * その間に同じマスをもう一度消すか変えると、もう1回と数える。
 * 操作の名前ではなく、決めた数が変わったかで数えるので、消す・打ち直す・待った・盤面を戻すのどれでも同じになる。
 * 消すか変えたその場で増え、元の数に戻しても減らない。
 */
export type NumberPyramidCorrections = {
  count: number;
  /** 今の1回の中で、決めた数を消すか変えたマス。ほかの空いたマスに数を入れて、続きが無くなったら `null`。 */
  changedCells: readonly number[] | null;
  /** 入れてすぐに打ち直したマス。押し間違いとして数えないのは、マスごとに1度までにする。 */
  retypedCells: readonly number[];
};

export const noNumberPyramidCorrections: NumberPyramidCorrections = {
  count: 0,
  changedCells: null,
  retypedCells: [],
};

/** 桁の足りない数は、まだ決めた数ではない。 */
function isDecidedNumberPyramidCell(
  { baseSize, cells }: NumberPyramidState,
  cellIndex: number,
): boolean {
  const value = cells[cellIndex] ?? null;
  return (
    value !== null &&
    !isPartialNumberPyramidNumber(
      getNumberPyramidCellPosition(baseSize, cellIndex).row,
      value,
    )
  );
}

function countChangedCells(
  corrections: NumberPyramidCorrections,
  cellIndices: readonly number[],
): NumberPyramidCorrections {
  const { count, changedCells } = corrections;
  const continues =
    changedCells !== null &&
    !cellIndices.some((cellIndex) => changedCells.includes(cellIndex));
  return {
    ...corrections,
    count: continues ? count : count + 1,
    changedCells: continues ? [...changedCells, ...cellIndices] : cellIndices,
  };
}

type NumberPyramidCellChange = {
  cellIndex: number;
  before: NumberPyramidState;
  after: NumberPyramidState;
  /** 数字を押して変えたか。消す・待ったなら `false`。 */
  entersNumber: boolean;
  /** 前の数を、ほかのマスへ移らずに変えたか。 */
  isJustEntered: boolean;
};

export function countNumberPyramidCellChange(
  corrections: NumberPyramidCorrections,
  {
    cellIndex,
    before,
    after,
    entersNumber,
    isJustEntered,
  }: NumberPyramidCellChange,
): NumberPyramidCorrections {
  const value = after.cells[cellIndex];
  if (before.cells[cellIndex] === value) {
    return corrections;
  }
  const { changedCells, retypedCells } = corrections;
  if (!isDecidedNumberPyramidCell(before, cellIndex)) {
    const startsNewNumber =
      entersNumber && changedCells?.includes(cellIndex) === false;
    return startsNewNumber
      ? { ...corrections, changedCells: null }
      : corrections;
  }
  if (isJustEntered && !retypedCells.includes(cellIndex)) {
    // 待ったで前の数に戻ると、そのマスはまだ変えていないことになる。
    const returnsToOldNumber = !entersNumber && value !== null;
    return {
      ...corrections,
      changedCells:
        returnsToOldNumber && changedCells !== null
          ? changedCells.filter((other) => other !== cellIndex)
          : changedCells,
      retypedCells: [...retypedCells, cellIndex],
    };
  }
  return countChangedCells(corrections, [cellIndex]);
}

export function countNumberPyramidRestart(
  corrections: NumberPyramidCorrections,
  state: NumberPyramidState,
  editableCells: readonly number[],
): NumberPyramidCorrections {
  const removedCells = editableCells.filter((cellIndex) =>
    isDecidedNumberPyramidCell(state, cellIndex),
  );
  return removedCells.length === 0
    ? corrections
    : countChangedCells(corrections, removedCells);
}

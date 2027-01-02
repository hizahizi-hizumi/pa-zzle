import {
  getNumberPyramidCellPosition,
  type NumberPyramidCellPosition,
} from "@/games/number-pyramid/puzzle/board";
import { isPartialNumberPyramidNumber } from "@/games/number-pyramid/puzzle/number-entry";
import type { NumberPyramidState } from "@/games/number-pyramid/puzzle/state";

/**
 * 決めた数を、後で消すか変えた回数。1つの直しに合わせて変えた数は、まとめて1回と数える。
 * 操作の名前ではなく、決めた数が変わったかで数えるので、消す・打ち直す・待った・盤面を戻すのどれでも同じになる。
 */
export type NumberPyramidCorrections = CorrectionTally & {
  /**
   * 決めた数を消したか、桁の足りない数に変えていて、変えた後の数がまだ決まっていないマス。
   * 同じ数に戻すこともあるので、決まるまでは `tally`（変える前の数え方）の回数を見せる。
   */
  rewriting: {
    cellIndex: number;
    value: number;
    tally: CorrectionTally;
  } | null;
};

type CorrectionTally = {
  count: number;
  /** 数を消し続けている間。次に数を入れるまでに変えた分を、同じ1回に含める。 */
  erasing: boolean;
  /** 今の直しに合わせて変えることになるマス。1度だけ、同じ1回に含める。 */
  followingCells: readonly number[];
  /** 直しを始めた下の段のマス。そこへ移した数がもとあったマスの直しを、入れ替えとして1度だけ同じ1回に含める。 */
  swapOriginCell: number | null;
  /** 上のマスから直したときに、その元の間違いがあるかもしれない、下のマス。どれか1つだけ、同じ1回に含める。 */
  causeCells: readonly number[];
  /** 入れてすぐに打ち直したマス。押し間違いとして数えないのは、マスごとに1度までにする。 */
  retypedCells: readonly number[];
};

export const noNumberPyramidCorrections: NumberPyramidCorrections = {
  count: 0,
  erasing: false,
  followingCells: [],
  swapOriginCell: null,
  causeCells: [],
  retypedCells: [],
  rewriting: null,
};

/** 一度見せた回数は、後の操作で減らない。 */
export function getNumberPyramidCorrectionCount({
  count,
  rewriting,
}: NumberPyramidCorrections): number {
  return rewriting?.tally.count ?? count;
}

/** ほかのマスへ移ったときのように、変えている途中の数を、そのままで決まったものとする。 */
export function settleNumberPyramidCorrections(
  corrections: NumberPyramidCorrections,
): NumberPyramidCorrections {
  return corrections.rewriting === null
    ? corrections
    : { ...corrections, rewriting: null };
}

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

function isAbove(
  upper: NumberPyramidCellPosition,
  lower: NumberPyramidCellPosition,
): boolean {
  const height = upper.row - lower.row;
  return (
    height > 0 &&
    upper.column <= lower.column &&
    lower.column <= upper.column + height
  );
}

/** `editableCells` のうち、数を決めてあるマスを、直したマスとの関係ごとに分ける。 */
function findRelatedCells(
  state: NumberPyramidState,
  editableCells: readonly number[],
  cellIndex: number,
) {
  const { baseSize } = state;
  const position = getNumberPyramidCellPosition(baseSize, cellIndex);
  const others = editableCells.filter(
    (other) => other !== cellIndex && isDecidedNumberPyramidCell(state, other),
  );
  return {
    aboveCells: others.filter((other) =>
      isAbove(getNumberPyramidCellPosition(baseSize, other), position),
    ),
    belowCells: others.filter((other) =>
      isAbove(position, getNumberPyramidCellPosition(baseSize, other)),
    ),
  };
}

type NumberPyramidCellChange = {
  cellIndex: number;
  before: NumberPyramidState;
  after: NumberPyramidState;
  /** 遊ぶ人が数を入れられるマス。 */
  editableCells: readonly number[];
  /** 数字を押して変えたか。消す・待ったなら `false`。 */
  entersNumber: boolean;
  /** 前の数を、ほかのマスへ移らずに変えたか。 */
  isJustEntered: boolean;
};

export function countNumberPyramidCellChange(
  { rewriting, ...tally }: NumberPyramidCorrections,
  change: NumberPyramidCellChange,
): NumberPyramidCorrections {
  const { cellIndex, before, after } = change;
  const oldValue = before.cells[cellIndex] ?? null;
  const newValue = after.cells[cellIndex] ?? null;
  if (oldValue === newValue) {
    return { ...tally, rewriting };
  }
  const continued = rewriting?.cellIndex === cellIndex ? rewriting : null;
  if (continued !== null && continued.value === newValue) {
    return { ...continued.tally, rewriting: null };
  }
  const startsRewriting =
    oldValue !== null &&
    isDecidedNumberPyramidCell(before, cellIndex) &&
    !isDecidedNumberPyramidCell(after, cellIndex);
  return {
    ...tallyCellChange(tally, change),
    rewriting: startsRewriting
      ? { cellIndex, value: oldValue, tally }
      : isDecidedNumberPyramidCell(after, cellIndex)
        ? null
        : continued,
  };
}

function tallyCellChange(
  corrections: CorrectionTally,
  {
    cellIndex,
    before,
    after,
    editableCells,
    entersNumber,
    isJustEntered,
  }: NumberPyramidCellChange,
): CorrectionTally {
  const { count, followingCells, swapOriginCell, causeCells, retypedCells } =
    corrections;
  const erasing = corrections.erasing && !entersNumber;
  if (!isDecidedNumberPyramidCell(before, cellIndex)) {
    return { ...corrections, erasing };
  }
  if (isJustEntered && !retypedCells.includes(cellIndex)) {
    // 待ったで前の数に戻ったときは、続けて入れる数までを、打ち直しの1度に含める。
    const returnsToOldNumber = !entersNumber && after.cells[cellIndex] !== null;
    return {
      ...corrections,
      erasing,
      followingCells: returnsToOldNumber
        ? [...followingCells, cellIndex]
        : followingCells,
      retypedCells: [...retypedCells, cellIndex],
    };
  }

  const { aboveCells, belowCells } = findRelatedCells(
    after,
    editableCells,
    cellIndex,
  );
  const isCause = causeCells.includes(cellIndex);
  const isSwapPartner =
    swapOriginCell !== null &&
    swapOriginCell !== cellIndex &&
    cellIndex < before.baseSize &&
    before.cells[swapOriginCell] === before.cells[cellIndex];
  const isSameCorrection =
    corrections.erasing ||
    isCause ||
    isSwapPartner ||
    followingCells.includes(cellIndex);
  const nextSwapOriginCell = cellIndex < before.baseSize ? cellIndex : null;
  if (!isSameCorrection) {
    return {
      count: count + 1,
      erasing: !entersNumber,
      followingCells: aboveCells,
      swapOriginCell: nextSwapOriginCell,
      causeCells: belowCells,
      retypedCells,
    };
  }
  return {
    count,
    erasing: !entersNumber,
    followingCells: [
      ...followingCells.filter((other) => other !== cellIndex),
      ...aboveCells.filter((other) => !followingCells.includes(other)),
    ],
    swapOriginCell: isCause
      ? nextSwapOriginCell
      : isSwapPartner
        ? null
        : swapOriginCell,
    causeCells: isCause ? [] : causeCells,
    retypedCells,
  };
}

/** 盤面を戻して消えた数は、全部をまとめて1回と数える。 */
export function countNumberPyramidRestart(
  corrections: NumberPyramidCorrections,
  state: NumberPyramidState,
  editableCells: readonly number[],
): NumberPyramidCorrections {
  const removesNumber = editableCells.some((cellIndex) =>
    isDecidedNumberPyramidCell(state, cellIndex),
  );
  return removesNumber
    ? {
        ...corrections,
        count: corrections.count + (corrections.erasing ? 0 : 1),
        erasing: true,
        followingCells: [],
        swapOriginCell: null,
        causeCells: [],
        rewriting: null,
      }
    : corrections;
}

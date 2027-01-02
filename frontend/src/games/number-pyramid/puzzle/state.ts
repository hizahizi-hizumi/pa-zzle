import {
  getNumberPyramidCellPosition,
  type NumberPyramidBoard,
  type NumberPyramidCell,
} from "@/games/number-pyramid/puzzle/board";
import {
  appendNumberPyramidDigit,
  isPartialNumberPyramidNumber,
  type NumberPyramidDigit,
  removeNumberPyramidDigit,
} from "@/games/number-pyramid/puzzle/number-entry";

/** `numbers` は小さい順。書くのをやめた、桁の足りない数も入る。`draft` は桁の足りない、書きかけの数。 */
export type NumberPyramidMemo = {
  numbers: readonly number[];
  draft: number | null;
};

/** `cells` は、最初からある数と、遊ぶ人が入れた数だけを持つ。 */
export type NumberPyramidState = NumberPyramidBoard & {
  memos: readonly NumberPyramidMemo[];
};

export const NUMBER_PYRAMID_UPPER_MEMO_LIMIT = 4;

const emptyMemo: NumberPyramidMemo = { numbers: [], draft: null };

export function createNumberPyramidInitialState({
  baseSize,
  cells,
}: NumberPyramidBoard): NumberPyramidState {
  return { baseSize, cells, memos: cells.map(() => emptyMemo) };
}

export function isEmptyNumberPyramidMemo({
  numbers,
  draft,
}: NumberPyramidMemo): boolean {
  return numbers.length === 0 && draft === null;
}

function isSameMemo(
  left: NumberPyramidMemo,
  right: NumberPyramidMemo,
): boolean {
  return (
    left.draft === right.draft &&
    left.numbers.length === right.numbers.length &&
    left.numbers.every((value, index) => value === right.numbers[index])
  );
}

export function isSameNumberPyramidState(
  left: NumberPyramidState,
  right: NumberPyramidState,
): boolean {
  return (
    left.baseSize === right.baseSize &&
    left.cells.every((cell, cellIndex) => cell === right.cells[cellIndex]) &&
    left.memos.every((memo, cellIndex) =>
      isSameMemo(memo, right.memos[cellIndex] ?? emptyMemo),
    )
  );
}

export function getNumberPyramidMemo(
  { memos }: Pick<NumberPyramidState, "memos">,
  cellIndex: number,
): NumberPyramidMemo {
  return memos[cellIndex] ?? emptyMemo;
}

function replaceAt<Item>(
  items: readonly Item[],
  index: number,
  replacement: Item,
): Item[] {
  return items.map((item, itemIndex) =>
    itemIndex === index ? replacement : item,
  );
}

function replaceCell(
  state: NumberPyramidState,
  cellIndex: number,
  value: NumberPyramidCell,
): NumberPyramidState {
  return value === state.cells[cellIndex]
    ? state
    : { ...state, cells: replaceAt(state.cells, cellIndex, value) };
}

function replaceMemo(
  state: NumberPyramidState,
  cellIndex: number,
  memo: NumberPyramidMemo,
): NumberPyramidState {
  return isSameMemo(memo, getNumberPyramidMemo(state, cellIndex))
    ? state
    : { ...state, memos: replaceAt(state.memos, cellIndex, memo) };
}

/** `continuesWriting` でなければ、桁の足りない数が入っていても新しい数を始める。受けない数字には `null` を返す。 */
export function enterNumberPyramidDigit(
  state: NumberPyramidState,
  cellIndex: number,
  digit: NumberPyramidDigit,
  continuesWriting: boolean,
): NumberPyramidState | null {
  const { row } = getNumberPyramidCellPosition(state.baseSize, cellIndex);
  const value = appendNumberPyramidDigit(
    row,
    continuesWriting ? (state.cells[cellIndex] ?? null) : null,
    digit,
  );
  return value === null ? null : replaceCell(state, cellIndex, value);
}

function isMemoFull(numbers: readonly number[], row: number): boolean {
  return row > 0 && numbers.length >= NUMBER_PYRAMID_UPPER_MEMO_LIMIT;
}

/** 4個でいっぱいのメモに押した途中の桁。新しい数にはならず、消すメモを始めの桁から選んでいる。 */
export function isPickingNumberPyramidMemoToErase({
  numbers,
  draft,
}: NumberPyramidMemo): boolean {
  return draft !== null && numbers.length >= NUMBER_PYRAMID_UPPER_MEMO_LIMIT;
}

/** もう書いてある数をもう一度書くと消す。上の段が4個でいっぱいなら `null` を返す。 */
function writeMemoNumber(
  numbers: readonly number[],
  row: number,
  value: number,
): number[] | null {
  if (numbers.includes(value)) {
    return numbers.filter((written) => written !== value);
  }
  return isMemoFull(numbers, row)
    ? null
    : [...numbers, value].sort((left, right) => left - right);
}

/** 書いたメモが黙って消えないよう、桁が足りなくても1つの数として残す。いっぱいのときの途中の桁は、消すメモを選んでいるだけなので捨てる。 */
function finishMemoDraft(
  { numbers, draft }: NumberPyramidMemo,
  row: number,
): NumberPyramidMemo {
  return {
    numbers:
      draft === null
        ? numbers
        : (writeMemoNumber(numbers, row, draft) ?? numbers),
    draft: null,
  };
}

/** 書きかけの数をそこで終え、次の数字から新しい数を始められるようにする。 */
export function finishNumberPyramidMemoDraft(
  state: NumberPyramidState,
  cellIndex: number,
): NumberPyramidState {
  const { row } = getNumberPyramidCellPosition(state.baseSize, cellIndex);
  return replaceMemo(
    state,
    cellIndex,
    finishMemoDraft(getNumberPyramidMemo(state, cellIndex), row),
  );
}

/**
 * 下の段は決まった位置に9個とも書け、上の段は狭いので個数を限る。
 * `continuesWriting` でなければ、書きかけをそこで終えて新しい数を始める。受けない数字には `null` を返す。
 */
export function writeNumberPyramidMemoDigit(
  state: NumberPyramidState,
  cellIndex: number,
  digit: NumberPyramidDigit,
  continuesWriting: boolean,
): NumberPyramidState | null {
  const { row } = getNumberPyramidCellPosition(state.baseSize, cellIndex);
  const memo = getNumberPyramidMemo(state, cellIndex);
  const { numbers, draft } = continuesWriting
    ? memo
    : finishMemoDraft(memo, row);
  const value = appendNumberPyramidDigit(row, draft, digit);
  if (value === null) {
    return null;
  }
  // 桁の足りないまま残した数も、同じ数をもう一度書いたら消すので、書きかけにはしない。
  if (isPartialNumberPyramidNumber(row, value) && !numbers.includes(value)) {
    // いっぱいのときも、書いてある数を消すための途中の桁は受ける。
    const canFinish =
      !isMemoFull(numbers, row) ||
      numbers.some((written) => String(written).startsWith(String(value)));
    return canFinish
      ? replaceMemo(state, cellIndex, { numbers, draft: value })
      : null;
  }
  const written = writeMemoNumber(numbers, row, value);
  return written === null
    ? null
    : replaceMemo(state, cellIndex, { numbers: written, draft: null });
}

/** 入れた数は1桁ずつ消す。数が無ければ、書きかけも含めてメモをまとめて消す。 */
export function eraseNumberPyramidCell(
  state: NumberPyramidState,
  cellIndex: number,
): NumberPyramidState {
  const value = state.cells[cellIndex] ?? null;
  if (value !== null) {
    return replaceCell(state, cellIndex, removeNumberPyramidDigit(value));
  }
  return replaceMemo(state, cellIndex, emptyMemo);
}

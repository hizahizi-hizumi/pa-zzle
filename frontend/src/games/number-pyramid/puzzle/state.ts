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

/** `numbers` は小さい順。`draft` は桁の足りない、書きかけの数。 */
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
  return { ...state, memos: replaceAt(state.memos, cellIndex, memo) };
}

export function enterNumberPyramidDigit(
  state: NumberPyramidState,
  cellIndex: number,
  digit: NumberPyramidDigit,
): NumberPyramidState {
  const { row } = getNumberPyramidCellPosition(state.baseSize, cellIndex);
  const value = appendNumberPyramidDigit(
    row,
    state.cells[cellIndex] ?? null,
    digit,
  );
  return value === null ? state : replaceCell(state, cellIndex, value);
}

/** もう書いてある数をもう一度書くと消す。下の段は決まった位置に9個とも書け、上の段は狭いので個数を限る。 */
export function writeNumberPyramidMemoDigit(
  state: NumberPyramidState,
  cellIndex: number,
  digit: NumberPyramidDigit,
): NumberPyramidState {
  const { row } = getNumberPyramidCellPosition(state.baseSize, cellIndex);
  const { numbers, draft } = getNumberPyramidMemo(state, cellIndex);
  const value = appendNumberPyramidDigit(row, draft, digit);
  if (value === null) {
    return state;
  }
  const full = row > 0 && numbers.length >= NUMBER_PYRAMID_UPPER_MEMO_LIMIT;

  if (isPartialNumberPyramidNumber(row, value)) {
    // いっぱいのときも、書いてある数を消すための書きかけは受ける。
    const canFinish =
      !full ||
      numbers.some((written) => String(written).startsWith(String(value)));
    return canFinish
      ? replaceMemo(state, cellIndex, { numbers, draft: value })
      : state;
  }
  if (numbers.includes(value)) {
    return replaceMemo(state, cellIndex, {
      numbers: numbers.filter((written) => written !== value),
      draft: null,
    });
  }
  return full
    ? state
    : replaceMemo(state, cellIndex, {
        numbers: [...numbers, value].sort((left, right) => left - right),
        draft: null,
      });
}

/** 入れた数は1桁ずつ消す。数が無ければメモを、書きかけは1桁ずつ、書き終えた数はまとめて消す。 */
export function eraseNumberPyramidCell(
  state: NumberPyramidState,
  cellIndex: number,
): NumberPyramidState {
  const value = state.cells[cellIndex] ?? null;
  if (value !== null) {
    return replaceCell(state, cellIndex, removeNumberPyramidDigit(value));
  }
  const memo = getNumberPyramidMemo(state, cellIndex);
  if (isEmptyNumberPyramidMemo(memo)) {
    return state;
  }
  return replaceMemo(
    state,
    cellIndex,
    memo.draft === null
      ? emptyMemo
      : { ...memo, draft: removeNumberPyramidDigit(memo.draft) },
  );
}

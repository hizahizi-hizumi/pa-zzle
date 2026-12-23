import {
  getNumberSnakeCellDistance,
  getNumberSnakeLastNumber,
  isNumberSnakeGivenCell,
  listUnplacedNumberSnakeNumbers,
  type NumberSnakeBoard,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";

/** 別のマスにあった同じ数字は移し、マスにあった別の数字は置き換える。 */
export function placeNumberSnakeNumber(
  board: NumberSnakeBoard,
  numbers: NumberSnakeNumbers,
  cellIndex: number,
  number: number,
): NumberSnakeNumbers {
  const placeable =
    cellIndex in numbers &&
    Number.isInteger(number) &&
    number >= 1 &&
    number <= getNumberSnakeLastNumber(board) &&
    !isNumberSnakeGivenCell(board, cellIndex) &&
    !board.givens.includes(number) &&
    numbers[cellIndex] !== number;
  if (!placeable) {
    return numbers;
  }

  return numbers.map((current, index) => {
    if (index === cellIndex) {
      return number;
    }
    return current === number ? null : current;
  });
}

export function removeNumberSnakeNumber(
  board: NumberSnakeBoard,
  numbers: NumberSnakeNumbers,
  cellIndex: number,
): NumberSnakeNumbers {
  if (
    typeof numbers[cellIndex] !== "number" ||
    isNumberSnakeGivenCell(board, cellIndex)
  ) {
    return numbers;
  }
  return numbers.map((current, index) =>
    index === cellIndex ? null : current,
  );
}

/** `placed` を置いた後に続けて置く数字。先にまだ置いていない数字が無ければ、残りでいちばん小さいもの。 */
export function findNumberSnakeNumberAfterPlacing(
  numbers: NumberSnakeNumbers,
  placed: number,
): number | null {
  const unplaced = listUnplacedNumberSnakeNumbers(numbers);
  return unplaced.find((number) => number > placed) ?? unplaced[0] ?? null;
}

/**
 * 盤面の `pressed` を押して選ぶ数字。その辺りを埋めるために押すので、先にまだ置いていない数字が無ければ、
 * 手前でいちばん近いものにする。
 */
export function findNumberSnakeNumberNear(
  numbers: NumberSnakeNumbers,
  pressed: number,
): number | null {
  const unplaced = listUnplacedNumberSnakeNumbers(numbers);
  return unplaced.find((number) => number > pressed) ?? unplaced.at(-1) ?? null;
}

export type NumberSnakeTraceHead = { number: number; cellIndex: number };

/**
 * なぞりを、先端の隣のマスへ1つ進める。空いているマスには次の数字を置き、次の数字が既にあるマスへはそのまま進む。
 * 次の数字がほかのマスにあるか、マスに違う数字があるときは進めない。
 */
export function advanceNumberSnakeTrace(
  board: NumberSnakeBoard,
  numbers: NumberSnakeNumbers,
  head: NumberSnakeTraceHead,
  cellIndex: number,
): { numbers: NumberSnakeNumbers; head: NumberSnakeTraceHead } {
  const stopped = { numbers, head };
  const nextNumber = head.number + 1;
  if (
    !(cellIndex in numbers) ||
    getNumberSnakeCellDistance(board.size, head.cellIndex, cellIndex) !== 1
  ) {
    return stopped;
  }

  const nextHead = { number: nextNumber, cellIndex };
  if (numbers[cellIndex] === nextNumber) {
    return { numbers, head: nextHead };
  }
  if (numbers[cellIndex] !== null || numbers.includes(nextNumber)) {
    return stopped;
  }

  const placed = placeNumberSnakeNumber(board, numbers, cellIndex, nextNumber);
  return placed === numbers ? stopped : { numbers: placed, head: nextHead };
}

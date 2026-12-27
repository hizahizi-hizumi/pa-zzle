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

/**
 * `placed` を置いた後に続けて置く数字。道の切れはしは前後どちらへも延ばすので、まず隣の数字を、先・手前の順に見る。
 * どちらも置いてあれば、先でいちばん近いもの、先に無ければ残りでいちばん小さいもの。
 */
export function findNumberSnakeNumberAfterPlacing(
  numbers: NumberSnakeNumbers,
  placed: number,
): number | null {
  const unplaced = listUnplacedNumberSnakeNumbers(numbers);
  return (
    [placed + 1, placed - 1].find((number) => unplaced.includes(number)) ??
    unplaced.find((number) => number > placed) ??
    unplaced[0] ??
    null
  );
}

/** `previousPlaced` から、間の置いてある数字だけを飛ばして、小さい方へ続けて `placed` を置いたか。 */
export function continuesToSmallerNumberSnakeNumber(
  numbers: NumberSnakeNumbers,
  previousPlaced: number,
  placed: number,
): boolean {
  return (
    placed < previousPlaced &&
    !listUnplacedNumberSnakeNumbers(numbers).some(
      (number) => placed < number && number < previousPlaced,
    )
  );
}

/** 番号の進む向き。1 は大きい方、-1 は小さい方。 */
export type NumberSnakeStep = 1 | -1;

/**
 * 盤面の `from` から `step` の向きで、いちばん近いまだ置いていない数字。その辺りを埋めるために選ぶので、その向きに無ければ、
 * 逆の向きでいちばん近いものにする。
 */
export function findNumberSnakeNumberNear(
  numbers: NumberSnakeNumbers,
  from: number,
  step: NumberSnakeStep,
): number | null {
  const unplaced = listUnplacedNumberSnakeNumbers(numbers);
  const smaller = unplaced.findLast((number) => number < from);
  const larger = unplaced.find((number) => number > from);
  return (step === 1 ? (larger ?? smaller) : (smaller ?? larger)) ?? null;
}

/** 盤面の `from` から空いているマスへなぞるときの向き。選んでいる数字が続くか、手前だけが空いていれば、小さい方へ進む。 */
export function chooseNumberSnakeTraceStep(
  numbers: NumberSnakeNumbers,
  from: number,
  selectedNumber: number | null,
): NumberSnakeStep {
  const unplaced = listUnplacedNumberSnakeNumbers(numbers);
  const onlySmallerIsUnplaced =
    unplaced.includes(from - 1) && !unplaced.includes(from + 1);
  return selectedNumber === from - 1 || onlySmallerIsUnplaced ? -1 : 1;
}

export type NumberSnakeTraceHead = { number: number; cellIndex: number };

/**
 * 続く数字がほかのマスにあるせいで、先端の隣の空いているマス `cellIndex` へ進めないときの、その続く数字。
 */
export function findNumberBlockingNumberSnakeTrace(
  { size }: NumberSnakeBoard,
  numbers: NumberSnakeNumbers,
  head: NumberSnakeTraceHead,
  cellIndex: number,
  step: NumberSnakeStep,
): number | null {
  const nextNumber = head.number + step;
  return numbers[cellIndex] === null &&
    getNumberSnakeCellDistance(size, head.cellIndex, cellIndex) === 1 &&
    numbers.includes(nextNumber)
    ? nextNumber
    : null;
}

/**
 * なぞりを、先端の隣のマスへ `step` の向きに1つ進める。空いているマスには続く数字を置き、続く数字が既にあるマスへは
 * そのまま進む。続く数字がほかのマスにあるか、マスに違う数字があるときは進めない。
 */
export function advanceNumberSnakeTrace(
  board: NumberSnakeBoard,
  numbers: NumberSnakeNumbers,
  head: NumberSnakeTraceHead,
  cellIndex: number,
  step: NumberSnakeStep,
): { numbers: NumberSnakeNumbers; head: NumberSnakeTraceHead } {
  const stopped = { numbers, head };
  const nextNumber = head.number + step;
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

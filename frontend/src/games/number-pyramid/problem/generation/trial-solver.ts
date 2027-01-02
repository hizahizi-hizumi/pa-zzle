import {
  listNumberPyramidSums,
  type NumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";

/** 計算を止めるための上限で、人の難しさとは関わらない。 */
const INPUT_LIMIT = 4000;

const LARGEST_BASE_VALUE = 9;

export type NumberPyramidTrial = {
  solved: boolean;
  /** 試した数が外れて、戻した回数。 */
  failedTrialCount: number;
  inputCount: number;
  /** 残りを足し算で埋める形で、遊ぶ人が入れる数。 */
  enteredCount: number;
};

type Values = ReadonlyMap<number, number>;

/**
 * 読まずに押し切る解き方。足し引きで進め、進めなくなったら、下の段の1マス（入れるといちばん多く進む所）に
 * `digits` の順に数を入れる。赤くなるか、入らない数が出たら戻す。
 */
export function tryNumberPyramidDigits(
  { baseSize, cells }: NumberPyramidBoard,
  digits: readonly number[],
): NumberPyramidTrial {
  const sums = listNumberPyramidSums(baseSize).map(
    ({ totalCellIndex, addendCellIndices: [left, right] }) => ({
      total: totalCellIndex,
      left,
      right,
    }),
  );
  const baseCells = Array.from({ length: baseSize }, (_, index) => index);
  const trial = { failedTrialCount: 0, inputCount: 0, enteredCount: 0 };

  /** 3マス組で1つだけ空いているマス。 */
  function findLastCell(
    { total, left, right }: (typeof sums)[number],
    has: (cellIndex: number) => boolean,
  ): number | null {
    const empty = [total, left, right].filter((cellIndex) => !has(cellIndex));
    return empty.length === 1 ? empty[0]! : null;
  }

  function calculateNext(
    values: Values,
  ): { cellIndex: number; value: number } | null {
    let next: { cellIndex: number; value: number } | null = null;
    for (const sum of sums) {
      const cellIndex = findLastCell(sum, (index) => values.has(index));
      if (
        cellIndex === null ||
        (next !== null && next.cellIndex <= cellIndex)
      ) {
        continue;
      }
      const total = values.get(sum.total) ?? 0;
      const left = values.get(sum.left) ?? 0;
      const right = values.get(sum.right) ?? 0;
      next = {
        cellIndex,
        value: cellIndex === sum.total ? left + right : total - left - right,
      };
    }
    return next;
  }

  function countFollowingCells(known: ReadonlySet<number>): number {
    const filled = new Set(known);
    for (;;) {
      const added = sums.flatMap(
        (sum) => findLastCell(sum, (index) => filled.has(index)) ?? [],
      );
      if (added.length === 0) {
        return filled.size - known.size;
      }
      for (const cellIndex of added) {
        filled.add(cellIndex);
      }
    }
  }

  function isRed(values: Values): boolean {
    const base = baseCells.flatMap((cellIndex) => values.get(cellIndex) ?? []);
    return (
      new Set(base).size < base.length ||
      sums.some(({ total, left, right }) => {
        const shown = [total, left, right].map((index) => values.get(index));
        return (
          shown.every((value) => value !== undefined) &&
          shown[1]! + shown[2]! !== shown[0]
        );
      })
    );
  }

  function chooseTrialCell(values: Values): number {
    const empty = baseCells.filter((cellIndex) => !values.has(cellIndex));
    const counts = empty.map((cellIndex) =>
      countFollowingCells(new Set([...values.keys(), cellIndex])),
    );
    return empty[counts.indexOf(Math.max(...counts))]!;
  }

  function solve(initial: Values): boolean {
    const values = new Map(initial);
    for (
      let next = calculateNext(values);
      next !== null;
      next = calculateNext(values)
    ) {
      const { cellIndex, value } = next;
      if (value < 1 || (cellIndex < baseSize && value > LARGEST_BASE_VALUE)) {
        return false;
      }
      values.set(cellIndex, value);
      trial.inputCount += 1;
      if (!baseCells.every((index) => values.has(index))) {
        trial.enteredCount += 1;
      }
      if (isRed(values)) {
        return false;
      }
    }
    if (values.size === cells.length) {
      return true;
    }
    const cellIndex = chooseTrialCell(values);
    for (const digit of digits) {
      if (baseCells.some((index) => values.get(index) === digit)) {
        continue;
      }
      if (trial.inputCount > INPUT_LIMIT) {
        return false;
      }
      trial.inputCount += 1;
      trial.enteredCount += 1;
      const tried = new Map([...values, [cellIndex, digit]]);
      if (!isRed(tried) && solve(tried)) {
        return true;
      }
      trial.failedTrialCount += 1;
    }
    return false;
  }

  const solved = solve(
    new Map(
      cells.flatMap((value, cellIndex) =>
        value === null ? [] : [[cellIndex, value] as const],
      ),
    ),
  );
  return { solved, ...trial };
}

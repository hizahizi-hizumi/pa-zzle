/** マスの集まり。マスの番号（行優先）をビットの位置にする。 */
export type CellSet = bigint;

export const emptyCellSet: CellSet = 0n;

const wordBits = 32n;
const wordMask = 0xffff_ffffn;

function countWordBits(word: number): number {
  let value = word - ((word >>> 1) & 0x5555_5555);
  value = (value & 0x3333_3333) + ((value >>> 2) & 0x3333_3333);
  return Math.imul((value + (value >>> 4)) & 0x0f0f_0f0f, 0x0101_0101) >>> 24;
}

export function countCells(cells: CellSet): number {
  let count = 0;
  for (let rest = cells; rest !== 0n; rest >>= wordBits) {
    count += countWordBits(Number(rest & wordMask));
  }
  return count;
}

export function listCells(cells: CellSet): number[] {
  const indices: number[] = [];
  let offset = 0;
  for (let rest = cells; rest !== 0n; rest >>= wordBits) {
    let word = Number(rest & wordMask);
    while (word !== 0) {
      const bit = 31 - Math.clz32(word & -word);
      indices.push(offset + bit);
      word &= word - 1;
    }
    offset += Number(wordBits);
  }
  return indices;
}

export function toCellSet(cellIndices: readonly number[]): CellSet {
  return cellIndices.reduce(
    (cells, cellIndex) => cells | (1n << BigInt(cellIndex)),
    emptyCellSet,
  );
}

export function hasSingleCell(cells: CellSet): boolean {
  return cells !== 0n && (cells & (cells - 1n)) === 0n;
}

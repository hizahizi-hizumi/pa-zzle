/** マスの集まり。マスの番号（行優先）をビットの位置にする。最大の盤は49マスで、`number` のビット演算の32ビットに収まらない。 */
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
  for (let rest = cells; rest !== emptyCellSet; rest >>= wordBits) {
    count += countWordBits(Number(rest & wordMask));
  }
  return count;
}

export function listCells(cells: CellSet): number[] {
  const indices: number[] = [];
  let offset = 0;
  for (let rest = cells; rest !== emptyCellSet; rest >>= wordBits) {
    let word = Number(rest & wordMask);
    while (word !== 0) {
      indices.push(offset + 31 - Math.clz32(word & -word));
      word &= word - 1;
    }
    offset += Number(wordBits);
  }
  return indices;
}

export function getHighestCell(cells: CellSet): number {
  return cells.toString(2).length - 1;
}

export function hasCell(cells: CellSet, cellIndex: number): boolean {
  return ((cells >> BigInt(cellIndex)) & 1n) === 1n;
}

export function toCellSet(cellIndices: readonly number[]): CellSet {
  return cellIndices.reduce(
    (cells, cellIndex) => cells | (1n << BigInt(cellIndex)),
    emptyCellSet,
  );
}

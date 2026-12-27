/** マスの集まり。マスの番号（行優先）の桁を 1 にした整数で表す。 */
export type CellSet = bigint;

export const noCells: CellSet = 0n;

const chunkBits = 32n;
const chunkMask = 0xffffffffn;

export function toCellSet(cellIndices: Iterable<number>): CellSet {
  let cells = noCells;
  for (const cellIndex of cellIndices) {
    cells |= 1n << BigInt(cellIndex);
  }
  return cells;
}

function countChunkBits(chunk: number): number {
  const pairs = chunk - ((chunk >>> 1) & 0x55555555);
  const nibbles = (pairs & 0x33333333) + ((pairs >>> 2) & 0x33333333);
  return (((nibbles + (nibbles >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

/** 32マスずつの数に分ける。同じマスの集まりを何度も数えるとき、大きな整数の計算を減らすために使う。 */
export function toCellChunks(cells: CellSet): number[] {
  const chunks: number[] = [];
  for (let rest = cells; rest !== noCells; rest >>= chunkBits) {
    chunks.push(Number(rest & chunkMask));
  }
  return chunks;
}

/** 両方にあるマスの数。 */
export function countCommonCells(
  left: readonly number[],
  right: readonly number[],
): number {
  let count = 0;
  for (let index = 0; index < left.length; index += 1) {
    count += countChunkBits((left[index] ?? 0) & (right[index] ?? 0));
  }
  return count;
}

export function countCells(cells: CellSet): number {
  let count = 0;
  for (let rest = cells; rest !== noCells; rest >>= chunkBits) {
    count += countChunkBits(Number(rest & chunkMask));
  }
  return count;
}

/** 番号の小さい順のマス。 */
export function listCells(cells: CellSet): number[] {
  const cellIndices: number[] = [];
  let offset = 0;
  for (let rest = cells; rest !== noCells; rest >>= chunkBits) {
    let chunk = Number(rest & chunkMask);
    while (chunk !== 0) {
      const bit = 31 - Math.clz32(chunk & -chunk);
      cellIndices.push(offset + bit);
      chunk = (chunk & (chunk - 1)) >>> 0;
    }
    offset += Number(chunkBits);
  }
  return cellIndices;
}

export function hasCell(cells: CellSet, cellIndex: number): boolean {
  return ((cells >> BigInt(cellIndex)) & 1n) === 1n;
}

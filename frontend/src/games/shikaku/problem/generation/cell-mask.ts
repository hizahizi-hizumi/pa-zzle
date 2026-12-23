import type { ShikakuRectangle } from "@/games/shikaku/puzzle/board";

/**
 * マスの集合を、32ビットの語 `MASK_WORDS` 個で持つ（横10×縦12 の 120マスまで）。
 * 読みは1問で数万回マスの集合を比べるので、配列の中の位置で指し、集合ごとの入れ物を作らない。
 */
export const MASK_WORDS = 4;

const bitsPerWord = 32;

export const MAXIMUM_MASK_CELL_COUNT = MASK_WORDS * bitsPerWord;

export function addCellToMask(
  masks: Int32Array,
  offset: number,
  cellIndex: number,
): void {
  masks[offset + (cellIndex >> 5)]! |= 1 << (cellIndex & 31);
}

export function hasCellInMask(
  masks: Int32Array,
  offset: number,
  cellIndex: number,
): boolean {
  return ((masks[offset + (cellIndex >> 5)]! >>> (cellIndex & 31)) & 1) === 1;
}

export function addRectangleToMask(
  masks: Int32Array,
  offset: number,
  columns: number,
  { top, left, height, width }: ShikakuRectangle,
): void {
  for (let row = top; row < top + height; row += 1) {
    for (let column = left; column < left + width; column += 1) {
      addCellToMask(masks, offset, row * columns + column);
    }
  }
}

export function addMaskToMask(
  masks: Int32Array,
  offset: number,
  added: Int32Array,
  addedOffset: number,
): void {
  for (let word = 0; word < MASK_WORDS; word += 1) {
    masks[offset + word]! |= added[addedOffset + word]!;
  }
}

export function doMasksOverlap(
  masks: Int32Array,
  offset: number,
  others: Int32Array,
  otherOffset: number,
): boolean {
  return (
    ((masks[offset]! & others[otherOffset]!) |
      (masks[offset + 1]! & others[otherOffset + 1]!) |
      (masks[offset + 2]! & others[otherOffset + 2]!) |
      (masks[offset + 3]! & others[otherOffset + 3]!)) !==
    0
  );
}

export function createFullMask(cellCount: number): Int32Array {
  const mask = new Int32Array(MASK_WORDS);
  for (let cellIndex = 0; cellIndex < cellCount; cellIndex += 1) {
    addCellToMask(mask, 0, cellIndex);
  }
  return mask;
}

function countWordBits(word: number): number {
  let value = word - ((word >>> 1) & 0x55555555);
  value = (value & 0x33333333) + ((value >>> 2) & 0x33333333);
  return Math.imul((value + (value >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

export function countMaskCells(masks: Int32Array, offset: number): number {
  let count = 0;
  for (let word = 0; word < MASK_WORDS; word += 1) {
    count += countWordBits(masks[offset + word]!);
  }
  return count;
}

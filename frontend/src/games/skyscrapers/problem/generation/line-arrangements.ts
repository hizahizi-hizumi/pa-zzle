/** ビット `h - 1` が高さ `h` を表す。 */
export type HeightMask = number;

/** 並びの番号の集まり。`arrangementTable.wordCount` 語のビット列。 */
export type ArrangementSet = Uint32Array;

/** 行か列1本に入る、高さ 1〜一辺 の並び（順列）の全部を番号で扱うための表。 */
export type ArrangementTable = {
  size: number;
  fullMask: HeightMask;
  wordCount: number;
  /** `byHeight[place][height - 1]`: 手前から `place` 番目がその高さの並び。 */
  byHeight: readonly (readonly ArrangementSet[])[];
  /** `byMask[place][mask]`: 手前から `place` 番目が `mask` のどれかの高さの並び。 */
  byMask: readonly (readonly ArrangementSet[])[];
  /** `near`・`far` は手前と奥から見えるビルの数で、`0` は数を問わない。 */
  getVisibleSet: (near: number, far: number) => ArrangementSet;
};

const WORD_BITS = 32;

function listPermutations(size: number): number[][] {
  const permutations: number[][] = [];
  function extend(heights: readonly number[]): void {
    if (heights.length === size) {
      permutations.push([...heights]);
      return;
    }
    for (let height = 1; height <= size; height += 1) {
      if (!heights.includes(height)) {
        extend([...heights, height]);
      }
    }
  }
  extend([]);
  return permutations;
}

export function countVisibleHeights(heights: readonly number[]): number {
  let tallest = 0;
  let count = 0;
  for (const height of heights) {
    if (height > tallest) {
      tallest = height;
      count += 1;
    }
  }
  return count;
}

export function countMaskHeights(mask: number): number {
  let bits = mask - ((mask >>> 1) & 0x55555555);
  bits = (bits & 0x33333333) + ((bits >>> 2) & 0x33333333);
  return (((bits + (bits >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function createArrangementTable(size: number): ArrangementTable {
  const permutations = listPermutations(size);
  const wordCount = Math.ceil(permutations.length / WORD_BITS);
  const fullMask = (1 << size) - 1;

  function createSet(
    includes: (heights: readonly number[]) => boolean,
  ): ArrangementSet {
    const set = new Uint32Array(wordCount);
    for (const [order, heights] of permutations.entries()) {
      if (includes(heights)) {
        set[Math.floor(order / WORD_BITS)]! |= 1 << (order % WORD_BITS);
      }
    }
    return set;
  }

  const places = Array.from({ length: size }, (_, place) => place);
  const visibleSets = new Map<number, ArrangementSet>();
  return {
    size,
    fullMask,
    wordCount,
    byHeight: places.map((place) =>
      Array.from({ length: size }, (_, index) =>
        createSet((heights) => heights[place] === index + 1),
      ),
    ),
    byMask: places.map((place) =>
      Array.from({ length: fullMask + 1 }, (_, mask) =>
        createSet((heights) => ((mask >> (heights[place]! - 1)) & 1) === 1),
      ),
    ),
    getVisibleSet(near, far) {
      const key = near * (size + 1) + far;
      const known = visibleSets.get(key);
      if (known) {
        return known;
      }
      const set = createSet(
        (heights) =>
          (near === 0 || countVisibleHeights(heights) === near) &&
          (far === 0 || countVisibleHeights(heights.toReversed()) === far),
      );
      visibleSets.set(key, set);
      return set;
    },
  };
}

const tables = new Map<number, ArrangementTable>();

export function getArrangementTable(size: number): ArrangementTable {
  const known = tables.get(size);
  if (known) {
    return known;
  }
  const table = createArrangementTable(size);
  tables.set(size, table);
  return table;
}

import {
  type ArrangementSet,
  type ArrangementTable,
  countMaskHeights,
  getArrangementTable,
  type HeightMask,
} from "@/games/skyscrapers/problem/generation/line-arrangements";

/** 外の数字。行ごとに左・右、続けて列ごとに上・下の順で、`0` は数字の無い所。 */
export type ClueNumbers = readonly number[];

export type ReadingLine = {
  cells: readonly number[];
  arrangements: ArrangementSet;
  hasClue: boolean;
};

export type ReadingBoard = {
  size: number;
  table: ArrangementTable;
  clues: ClueNumbers;
  /** 行を上から、続けて列を左から。 */
  lines: readonly ReadingLine[];
};

export type Candidates = HeightMask[];

export type CellCandidates = readonly [cell: number, remaining: HeightMask];

export function isDecided(mask: HeightMask): boolean {
  return (mask & (mask - 1)) === 0;
}

export function findTallestHeight(mask: HeightMask): number {
  return 32 - Math.clz32(mask);
}

export function findLowestHeight(mask: HeightMask): number {
  return findTallestHeight(mask & -mask);
}

export function createReadingBoard(clues: ClueNumbers): ReadingBoard {
  const size = clues.length / 4;
  const table = getArrangementTable(size);
  const orders = Array.from({ length: size }, (_, order) => order);
  const cellLines = [
    ...orders.map((row) => orders.map((column) => row * size + column)),
    ...orders.map((column) => orders.map((row) => row * size + column)),
  ];
  return {
    size,
    table,
    clues,
    lines: cellLines.map((cells, index) => {
      const near = clues[index * 2]!;
      const far = clues[index * 2 + 1]!;
      return {
        cells,
        arrangements: table.getVisibleSet(near, far),
        hasClue: near > 0 || far > 0,
      };
    }),
  };
}

/** 外の数字のある側ごとに、その数字と、そこから順に並べたマス。 */
export function listCluedViews({
  lines,
  clues,
}: ReadingBoard): { clue: number; inwardCells: readonly number[] }[] {
  return lines
    .flatMap(({ cells }, index) => [
      { clue: clues[index * 2]!, inwardCells: cells },
      { clue: clues[index * 2 + 1]!, inwardCells: cells.toReversed() },
    ])
    .filter(({ clue }) => clue > 0);
}

export function createClueCandidates(board: ReadingBoard): Candidates {
  const { size, table } = board;
  const candidates: Candidates = Array.from(
    { length: size * size },
    () => table.fullMask,
  );
  for (const { clue, inwardCells } of listCluedViews(board)) {
    for (const [distance, cell] of inwardCells.entries()) {
      const tallest = Math.min(size, size - clue + 1 + distance);
      candidates[cell]! &= (1 << tallest) - 1;
    }
    if (clue === 1) {
      candidates[inwardCells[0]!]! &= 1 << (size - 1);
    }
  }
  return candidates;
}

type LineSummary = {
  decided: HeightMask;
  /** 未定のマスの1つだけに入る高さ。 */
  single: HeightMask;
};

export function summarizeLine(
  cells: readonly number[],
  candidates: readonly HeightMask[],
  fullMask: HeightMask,
): LineSummary | null {
  let decided = 0;
  let repeated = 0;
  let seen = 0;
  for (const cell of cells) {
    const mask = candidates[cell]!;
    if (isDecided(mask)) {
      if (mask === 0 || (decided & mask) !== 0) {
        return null;
      }
      decided |= mask;
    }
    repeated |= seen & mask;
    seen |= mask;
  }
  return seen === fullMask
    ? { decided, single: seen & ~repeated & ~decided }
    : null;
}

export function reduceByDuplicates(
  mask: HeightMask,
  { decided, single }: LineSummary,
): HeightMask {
  const rest = mask & ~decided;
  return (rest & single) === 0 ? rest : rest & single;
}

/** 行・列の重複の読みを使い切る。決まりを満たせなくなったら `false`。 */
export function settleDuplicates(
  { lines, table }: ReadingBoard,
  candidates: Candidates,
): boolean {
  let changed = true;
  while (changed) {
    changed = false;
    for (const { cells } of lines) {
      const summary = summarizeLine(cells, candidates, table.fullMask);
      if (!summary) {
        return false;
      }
      for (const cell of cells) {
        const mask = candidates[cell]!;
        if (isDecided(mask)) {
          continue;
        }
        const reduced = reduceByDuplicates(mask, summary);
        if (reduced === 0) {
          return false;
        }
        if (reduced !== mask) {
          candidates[cell] = reduced;
          changed = true;
        }
      }
    }
  }
  return true;
}

export function hasArrangement(
  { table }: ReadingBoard,
  { cells, arrangements }: ReadingLine,
  candidates: readonly HeightMask[],
): boolean {
  const { size, wordCount, byMask } = table;
  for (let word = 0; word < wordCount; word += 1) {
    let bits = arrangements[word]!;
    for (let place = 0; place < size && bits !== 0; place += 1) {
      bits &= byMask[place]![candidates[cells[place]!]!]![word]!;
    }
    if (bits !== 0) {
      return true;
    }
  }
  return false;
}

export type LineReading = {
  weight: number;
  effects: readonly CellCandidates[];
};

const matchingWords = new Uint32Array(Math.ceil(5040 / 32));

export function readLine(
  { table }: ReadingBoard,
  { cells, arrangements }: ReadingLine,
  candidates: readonly HeightMask[],
): LineReading | null {
  const { size, wordCount, byMask, byHeight } = table;
  let weight = 0;
  for (let word = 0; word < wordCount; word += 1) {
    let bits = arrangements[word]!;
    for (let place = 0; place < size && bits !== 0; place += 1) {
      bits &= byMask[place]![candidates[cells[place]!]!]![word]!;
    }
    matchingWords[word] = bits;
    if (bits !== 0) {
      weight += countMaskHeights(bits);
    }
  }
  if (weight === 0) {
    return null;
  }

  function appears(place: number, heightIndex: number): boolean {
    const words = byHeight[place]![heightIndex]!;
    for (let word = 0; word < wordCount; word += 1) {
      if ((matchingWords[word]! & words[word]!) !== 0) {
        return true;
      }
    }
    return false;
  }

  const effects: CellCandidates[] = [];
  for (let place = 0; place < size; place += 1) {
    const cell = cells[place]!;
    const mask = candidates[cell]!;
    if (isDecided(mask)) {
      continue;
    }
    let remaining = 0;
    for (let heightIndex = 0; heightIndex < size; heightIndex += 1) {
      const bit = 1 << heightIndex;
      if ((mask & bit) !== 0 && appears(place, heightIndex)) {
        remaining |= bit;
      }
    }
    if (remaining !== mask) {
      effects.push([cell, remaining]);
    }
  }
  return { weight, effects };
}

export function isLineOpen(
  { cells }: ReadingLine,
  candidates: readonly HeightMask[],
): boolean {
  return cells.some((cell) => !isDecided(candidates[cell]!));
}

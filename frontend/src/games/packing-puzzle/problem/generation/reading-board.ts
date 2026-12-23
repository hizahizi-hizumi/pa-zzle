import {
  PACKING_PUZZLE_MINIMUM_PIECE_CELL_COUNT,
  type PackingPuzzleSolvedGrid,
} from "@/games/packing-puzzle/problem/problem";
import {
  countPackingPuzzleOrientations,
  type PackingPuzzleShape,
  rotatePackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

const wordBits = 32;
const cellCodeBase = 8;

/**
 * 解を調べるための盤面。マスは行優先の番号とし、マスの集まりを 0〜31 番の `low` と 32〜63 番の `high` のビットで持つ。
 * ピースは形の順に並べ直し、置き方はピース・向き・左上のマスの順に並べる。同じ問題なら、答えの記号の付け方に依らず同じ並びになる。
 */
export type PackingPuzzleReadingBoard = {
  rowCount: number;
  columnCount: number;
  openLow: number;
  openHigh: number;
  pieceCount: number;
  pieceCellCounts: readonly number[];
  placementPieces: Uint8Array;
  placementLows: Int32Array;
  placementHighs: Int32Array;
  /** ピースごとの、答えの置き方の番号。 */
  answerPlacements: readonly number[];
  notFirstColumnLow: number;
  notFirstColumnHigh: number;
  notLastColumnLow: number;
  notLastColumnHigh: number;
  /** 置き方が占めるマス（`low`、`high` の順）ごとの、その置き方ができるピースのビット。 */
  piecesByPlacedCells: ReadonlyMap<number, ReadonlyMap<number, number>>;
  /** 残りのピースのビットごとの、そのピースで埋められる広さ。求めたものから入れる。 */
  fillableSizes: (Uint8Array | undefined)[];
};

/** 空いているマスと、残りのピースのビットと、置ける置き方の番号。 */
export type PackingPuzzleReadingPosition = {
  low: number;
  high: number;
  remaining: number;
  candidates: Uint16Array;
};

export function countBits(word: number): number {
  let value = word - ((word >>> 1) & 0x55555555);
  value = (value & 0x33333333) + ((value >>> 2) & 0x33333333);
  return Math.imul((value + (value >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

function listOrientations(shape: PackingPuzzleShape): PackingPuzzleShape[] {
  return Array.from(
    { length: countPackingPuzzleOrientations(shape) },
    (_, quarterTurns) => rotatePackingPuzzleShape(shape, quarterTurns),
  ).toSorted(compareShapes);
}

/** 行優先に並べたマスを、始めから順に比べる。 */
function compareShapes(
  first: PackingPuzzleShape,
  second: PackingPuzzleShape,
): number {
  const length = Math.min(first.cells.length, second.cells.length);
  for (let index = 0; index < length; index += 1) {
    const left = first.cells[index]!;
    const right = second.cells[index]!;
    const difference =
      (left.row - right.row) * cellCodeBase + left.column - right.column;
    if (difference !== 0) {
      return difference;
    }
  }
  return first.cells.length - second.cells.length;
}

function toMask(cellIndexes: readonly number[]): [low: number, high: number] {
  let low = 0;
  let high = 0;
  for (const index of cellIndexes) {
    if (index < wordBits) {
      low |= 1 << index;
    } else {
      high |= 1 << (index - wordBits);
    }
  }
  return [low, high];
}

export function createPackingPuzzleReadingBoard({
  frame: { rowCount, columnCount, openCells },
  pieces,
}: PackingPuzzleSolvedGrid): PackingPuzzleReadingBoard {
  const cellIndexes = openCells.map((_, index) => index);
  const [openLow, openHigh] = toMask(
    cellIndexes.filter((index) => openCells[index]),
  );
  const [notFirstColumnLow, notFirstColumnHigh] = toMask(
    cellIndexes.filter((index) => index % columnCount !== 0),
  );
  const [notLastColumnLow, notLastColumnHigh] = toMask(
    cellIndexes.filter((index) => index % columnCount !== columnCount - 1),
  );

  const sortedPieces = pieces
    .map(({ shape, position }) => ({
      orientations: listOrientations(shape),
      cellCount: shape.cells.length,
      answer: toMask(
        shape.cells.map(
          ({ row, column }) =>
            (position.row + row) * columnCount + position.column + column,
        ),
      ),
    }))
    .toSorted((first, second) =>
      compareShapes(first.orientations[0]!, second.orientations[0]!),
    );

  const placementPieces: number[] = [];
  const placementLows: number[] = [];
  const placementHighs: number[] = [];
  const answerPlacements: number[] = [];
  const piecesByPlacedCells = new Map<number, Map<number, number>>();
  sortedPieces.forEach(({ orientations, answer }, pieceIndex) => {
    for (const shape of orientations) {
      for (let top = 0; top + shape.rowCount <= rowCount; top += 1) {
        for (let left = 0; left + shape.columnCount <= columnCount; left += 1) {
          const [low, high] = toMask(
            shape.cells.map(
              ({ row, column }) => (top + row) * columnCount + left + column,
            ),
          );
          if ((low & ~openLow) !== 0 || (high & ~openHigh) !== 0) {
            continue;
          }
          if (low === answer[0] && high === answer[1]) {
            answerPlacements[pieceIndex] = placementPieces.length;
          }
          placementPieces.push(pieceIndex);
          placementLows.push(low);
          placementHighs.push(high);
          const piecesByHigh = piecesByPlacedCells.get(low) ?? new Map();
          piecesByPlacedCells.set(low, piecesByHigh);
          piecesByHigh.set(
            high,
            (piecesByHigh.get(high) ?? 0) | (1 << pieceIndex),
          );
        }
      }
    }
  });

  return {
    rowCount,
    columnCount,
    openLow,
    openHigh,
    pieceCount: pieces.length,
    pieceCellCounts: sortedPieces.map(({ cellCount }) => cellCount),
    placementPieces: Uint8Array.from(placementPieces),
    placementLows: Int32Array.from(placementLows),
    placementHighs: Int32Array.from(placementHighs),
    answerPlacements,
    notFirstColumnLow,
    notFirstColumnHigh,
    notLastColumnLow,
    notLastColumnHigh,
    piecesByPlacedCells,
    fillableSizes: [],
  };
}

export function createInitialReadingPosition({
  openLow,
  openHigh,
  pieceCount,
  placementPieces,
}: PackingPuzzleReadingBoard): PackingPuzzleReadingPosition {
  return {
    low: openLow,
    high: openHigh,
    remaining: (1 << pieceCount) - 1,
    candidates: Uint16Array.from(placementPieces, (_, index) => index),
  };
}

export function isFilledPosition({
  low,
  high,
}: Pick<PackingPuzzleReadingPosition, "low" | "high">): boolean {
  return low === 0 && high === 0;
}

const candidateBuffer = new Uint16Array(4096);

export function placeOnPosition(
  { placementPieces, placementLows, placementHighs }: PackingPuzzleReadingBoard,
  { low, high, remaining, candidates }: PackingPuzzleReadingPosition,
  placement: number,
): PackingPuzzleReadingPosition {
  const piece = placementPieces[placement]!;
  const placedLow = placementLows[placement]!;
  const placedHigh = placementHighs[placement]!;
  let count = 0;
  for (const candidate of candidates) {
    if (
      placementPieces[candidate] !== piece &&
      (placementLows[candidate]! & placedLow) === 0 &&
      (placementHighs[candidate]! & placedHigh) === 0
    ) {
      candidateBuffer[count] = candidate;
      count += 1;
    }
  }
  return {
    low: low & ~placedLow,
    high: high & ~placedHigh,
    remaining: remaining & ~(1 << piece),
    candidates: candidateBuffer.slice(0, count),
  };
}

function getFillableSizes(
  { fillableSizes, pieceCellCounts }: PackingPuzzleReadingBoard,
  remaining: number,
): Uint8Array {
  const known = fillableSizes[remaining];
  if (known) {
    return known;
  }
  const sizes = new Uint8Array(wordBits * 2 + 1);
  sizes[0] = 1;
  pieceCellCounts.forEach((cellCount, pieceIndex) => {
    if ((remaining & (1 << pieceIndex)) === 0) {
      return;
    }
    for (let size = sizes.length - 1; size >= cellCount; size -= 1) {
      sizes[size] = sizes[size]! | sizes[size - cellCount]!;
    }
  });
  fillableSizes[remaining] = sizes;
  return sizes;
}

/** つながった空きのどれかが `matches` に当たるか。 */
function someGap(
  {
    columnCount,
    notFirstColumnLow,
    notFirstColumnHigh,
    notLastColumnLow,
    notLastColumnHigh,
  }: PackingPuzzleReadingBoard,
  low: number,
  high: number,
  matches: (gapLow: number, gapHigh: number) => boolean,
): boolean {
  const carry = wordBits - columnCount;
  let restLow = low;
  let restHigh = high;
  while (restLow !== 0 || restHigh !== 0) {
    let gapLow = restLow & -restLow;
    let gapHigh = restLow === 0 ? restHigh & -restHigh : 0;
    while (true) {
      const eastLow = gapLow & notLastColumnLow;
      const eastHigh = gapHigh & notLastColumnHigh;
      const westLow = gapLow & notFirstColumnLow;
      const westHigh = gapHigh & notFirstColumnHigh;
      const nextLow =
        (gapLow |
          (gapLow << columnCount) |
          (gapLow >>> columnCount) |
          (gapHigh << carry) |
          (eastLow << 1) |
          (westLow >>> 1) |
          (westHigh << (wordBits - 1))) &
        restLow;
      const nextHigh =
        (gapHigh |
          (gapHigh << columnCount) |
          (gapLow >>> carry) |
          (gapHigh >>> columnCount) |
          (eastHigh << 1) |
          (eastLow >>> (wordBits - 1)) |
          (westHigh >>> 1)) &
        restHigh;
      if (nextLow === gapLow && nextHigh === gapHigh) {
        break;
      }
      gapLow = nextLow;
      gapHigh = nextHigh;
    }
    if (matches(gapLow, gapHigh)) {
      return true;
    }
    restLow &= ~gapLow;
    restHigh &= ~gapHigh;
  }
  return false;
}

/** 置いた後の空きに、残りのピースで埋められない広さのものが残るか。 */
export function leavesUnfillableGap(
  board: PackingPuzzleReadingBoard,
  { low, high, remaining }: PackingPuzzleReadingPosition,
  placement: number,
): boolean {
  const fillable = getFillableSizes(
    board,
    remaining & ~(1 << board.placementPieces[placement]!),
  );
  return someGap(
    board,
    low & ~board.placementLows[placement]!,
    high & ~board.placementHighs[placement]!,
    (gapLow, gapHigh) => fillable[countBits(gapLow) + countBits(gapHigh)] === 0,
  );
}

/** 置いた後に、1個のピースでしか埋められない広さなのに、残りのどのピースとも形の合わない空きが残るか。 */
export function leavesMisfitGap(
  board: PackingPuzzleReadingBoard,
  { low, high, remaining }: PackingPuzzleReadingPosition,
  placement: number,
): boolean {
  const { piecesByPlacedCells } = board;
  const rest = remaining & ~(1 << board.placementPieces[placement]!);
  return someGap(
    board,
    low & ~board.placementLows[placement]!,
    high & ~board.placementHighs[placement]!,
    (gapLow, gapHigh) =>
      countBits(gapLow) + countBits(gapHigh) <
        PACKING_PUZZLE_MINIMUM_PIECE_CELL_COUNT * 2 &&
      ((piecesByPlacedCells.get(gapLow)?.get(gapHigh) ?? 0) & rest) === 0,
  );
}

/** マスの番号ごとの、そこを覆う置き方の数。 */
export function countCandidatesByCell(
  { placementLows, placementHighs }: PackingPuzzleReadingBoard,
  candidates: Uint16Array,
): Uint16Array {
  const counts = new Uint16Array(wordBits * 2);
  for (const candidate of candidates) {
    for (let bits = placementLows[candidate]!; bits !== 0; bits &= bits - 1) {
      counts[31 - Math.clz32(bits & -bits)]! += 1;
    }
    for (let bits = placementHighs[candidate]!; bits !== 0; bits &= bits - 1) {
      counts[63 - Math.clz32(bits & -bits)]! += 1;
    }
  }
  return counts;
}

export function hasCell(low: number, high: number, cellIndex: number): boolean {
  return cellIndex < wordBits
    ? (low & (1 << cellIndex)) !== 0
    : (high & (1 << (cellIndex - wordBits))) !== 0;
}

export function listCandidatesOnCell(
  { placementLows, placementHighs }: PackingPuzzleReadingBoard,
  candidates: Uint16Array,
  cellIndex: number,
): Uint16Array {
  return candidates.filter((candidate) =>
    hasCell(placementLows[candidate]!, placementHighs[candidate]!, cellIndex),
  );
}

/** 入る置き方が最も少ない空きマス（同じ数なら番号の小さいマス）。どのピースも入らない空きマスがあれば `null`。 */
export function findNarrowestCell(
  board: PackingPuzzleReadingBoard,
  { low, high, candidates }: PackingPuzzleReadingPosition,
): number | null {
  const counts = countCandidatesByCell(board, candidates);
  let narrowest: number | null = null;
  for (let index = 0; index < counts.length; index += 1) {
    if (!hasCell(low, high, index)) {
      continue;
    }
    if (counts[index] === 0) {
      return null;
    }
    if (narrowest === null || counts[index]! < counts[narrowest]!) {
      narrowest = index;
    }
  }
  return narrowest;
}

/**
 * くぼみや角。周りの空きが最も少ない空きマスを選び、同じなら、見て分かる置き方を除いた残りが少ないほう、番号の小さいほうを選ぶ。
 * `placements` はそこに残る置き方で、行き詰まっていれば空。
 */
export function findNook(
  board: PackingPuzzleReadingBoard,
  position: PackingPuzzleReadingPosition,
): { cell: number; placements: Uint16Array } {
  const { rowCount, columnCount } = board;
  const { low, high, candidates } = position;
  let fewestOpenNeighborCount = Number.POSITIVE_INFINITY;
  let nooks: number[] = [];
  for (let cell = 0; cell < rowCount * columnCount; cell += 1) {
    if (!hasCell(low, high, cell)) {
      continue;
    }
    const column = cell % columnCount;
    const openNeighborCount = [
      cell >= columnCount && hasCell(low, high, cell - columnCount),
      cell + columnCount < rowCount * columnCount &&
        hasCell(low, high, cell + columnCount),
      column > 0 && hasCell(low, high, cell - 1),
      column < columnCount - 1 && hasCell(low, high, cell + 1),
    ].filter(Boolean).length;
    if (openNeighborCount < fewestOpenNeighborCount) {
      fewestOpenNeighborCount = openNeighborCount;
      nooks = [cell];
    } else if (openNeighborCount === fewestOpenNeighborCount) {
      nooks.push(cell);
    }
  }
  return nooks
    .map((cell) => ({
      cell,
      placements: listCandidatesOnCell(board, candidates, cell).filter(
        (placement) => !leavesUnfillableGap(board, position, placement),
      ),
    }))
    .reduce((fewest, nook) =>
      nook.placements.length < fewest.placements.length ? nook : fewest,
    );
}

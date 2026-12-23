import {
  analyzePackingPuzzleDifficulty,
  type PackingPuzzleDifficultyAnalysis,
} from "@/games/packing-puzzle/problem/difficulty-analysis";
import {
  PACKING_PUZZLE_MAXIMUM_PIECE_CELL_COUNT,
  PACKING_PUZZLE_MINIMUM_PIECE_CELL_COUNT,
  parsePackingPuzzleGrid,
} from "@/games/packing-puzzle/problem/problem";
import {
  countPackingPuzzleOrientations,
  createPackingPuzzleShape,
  getPackingPuzzleRotationKey,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  pickProblemValue,
} from "@/games/problem-seed";

/** `closedCellCount` は枠から除くマスの数、`holeCount` はそのうち辺に触れない所から始める塊の数。 */
export type PackingPuzzleCandidateConditions = {
  rowCount: number;
  columnCount: number;
  closedCellCount: number;
  holeCount: number;
};

export type PackingPuzzleCandidateResult =
  | {
      status: "generated";
      /** 答えの格子（`parsePackingPuzzleGrid` の記法）。記号は左上から出た順に付ける。 */
      grid: string;
      difficultyAnalysis: PackingPuzzleDifficultyAnalysis;
    }
  | { status: "rejected"; reason: "no-frame" | "no-dissection" };

const frameAttemptLimit = 200;
const lumpAttemptLimit = 200;
const dissectionAttemptLimit = 60;
const regrowthLimit = 8;
const maximumHoleLumpSize = 2;
const maximumNotchLumpSize = 3;

/** 大きいピースが多いほど答えが1つに決まりやすいので、大きいものを多く選ぶ。 */
const cellCountWeights = [
  { cellCount: 4, weight: 1 },
  { cellCount: 5, weight: 2 },
  { cellCount: 6, weight: 3 },
] as const;
const totalCellCountWeight = cellCountWeights.reduce(
  (sum, { weight }) => sum + weight,
  0,
);

/** マスは行優先の番号で表す。 */
type Grid = {
  rowCount: number;
  columnCount: number;
  neighbors: readonly (readonly number[])[];
};

function createGrid(rowCount: number, columnCount: number): Grid {
  return {
    rowCount,
    columnCount,
    neighbors: Array.from({ length: rowCount * columnCount }, (_, index) => {
      const row = Math.floor(index / columnCount);
      const column = index % columnCount;
      return [
        ...(row > 0 ? [index - columnCount] : []),
        ...(column > 0 ? [index - 1] : []),
        ...(column < columnCount - 1 ? [index + 1] : []),
        ...(row < rowCount - 1 ? [index + columnCount] : []),
      ];
    }),
  };
}

function isInnerCell({ rowCount, columnCount }: Grid, index: number): boolean {
  const row = Math.floor(index / columnCount);
  const column = index % columnCount;
  return (
    row > 0 && row < rowCount - 1 && column > 0 && column < columnCount - 1
  );
}

/** `cells` に隣り合い `cells` に入っていないマスのうち、`accepts` に合うものを番号の順に並べる。 */
function listNeighborCells(
  { neighbors }: Grid,
  cells: ReadonlySet<number>,
  accepts: (index: number) => boolean,
): number[] {
  const found = new Set<number>();
  for (const cell of cells) {
    for (const neighbor of neighbors[cell]!) {
      if (!cells.has(neighbor) && accepts(neighbor)) {
        found.add(neighbor);
      }
    }
  }
  return [...found].sort((first, second) => first - second);
}

/** 1マスから、隣のマスを無作為に足して広げる。足せるマスが無くなったら、`cellCount` より小さいまま返す。 */
function growLump(
  grid: Grid,
  start: number,
  cellCount: number,
  accepts: (index: number) => boolean,
  random: ProblemRandom,
): Set<number> {
  const lump = new Set([start]);
  while (lump.size < cellCount) {
    const neighbors = listNeighborCells(grid, lump, accepts);
    if (neighbors.length === 0) {
      break;
    }
    lump.add(pickProblemValue(neighbors, random));
  }
  return lump;
}

function listRegionSizes(
  { neighbors }: Grid,
  open: readonly boolean[],
): number[] {
  const rest = new Set(
    open.flatMap((isOpen, index) => (isOpen ? [index] : [])),
  );
  const sizes: number[] = [];
  for (const start of rest) {
    rest.delete(start);
    const region = [start];
    // 反復中に足したマスも回るので、つながるマスが尽きるまで広がる。
    for (const cell of region) {
      for (const neighbor of neighbors[cell]!) {
        if (rest.delete(neighbor)) {
          region.push(neighbor);
        }
      }
    }
    sizes.push(region.length);
  }
  return sizes;
}

function rotateRows(rows: readonly string[]): string[] {
  return Array.from({ length: rows[0]!.length }, (_, column) =>
    rows
      .map((row) => row[column])
      .reverse()
      .join(""),
  );
}

/** 回して重なる枠は、答えも回せて1つに決まらない。 */
function isRotationSymmetric(
  { rowCount, columnCount }: Grid,
  open: readonly boolean[],
): boolean {
  const rows = Array.from({ length: rowCount }, (_, row) =>
    open
      .slice(row * columnCount, (row + 1) * columnCount)
      .map((isOpen) => (isOpen ? "." : "#"))
      .join(""),
  );
  let rotated: readonly string[] = rows;
  for (let turn = 1; turn < 4; turn += 1) {
    rotated = rotateRows(rotated);
    if (rotated.join("/") === rows.join("/")) {
      return true;
    }
  }
  return false;
}

function isUsableFrame(grid: Grid, open: readonly boolean[]): boolean {
  const { rowCount, columnCount } = grid;
  const touchesEverySide = [
    (index: number) => index < columnCount,
    (index: number) => index >= (rowCount - 1) * columnCount,
    (index: number) => index % columnCount === 0,
    (index: number) => index % columnCount === columnCount - 1,
  ].every((isOnSide) =>
    open.some((isOpen, index) => isOpen && isOnSide(index)),
  );
  return (
    touchesEverySide &&
    listRegionSizes(grid, open).length === 1 &&
    !isRotationSymmetric(grid, open)
  );
}

/**
 * 辺にもほかの穴にも触れない穴（1〜2マスの塊）を先に取り除き、残りを、辺に触れるマスから広げた欠け（1〜3マスの塊）で取り除いた枠。
 * 後から取り除く欠けは穴につながることがあるので、できた枠の穴の数は `holeCount` より少ないことがある。
 */
function createFrame(
  grid: Grid,
  { closedCellCount, holeCount }: PackingPuzzleCandidateConditions,
  random: ProblemRandom,
): boolean[] | null {
  const cells = grid.neighbors.map((_, index) => index);
  const innerCells = cells.filter((index) => isInnerCell(grid, index));
  const edgeCells = cells.filter((index) => !isInnerCell(grid, index));
  for (let attempt = 0; attempt < frameAttemptLimit; attempt += 1) {
    const open = cells.map(() => true);
    let closedCount = 0;
    let remainingHoleCount = holeCount;
    for (
      let lumpAttempt = 0;
      closedCount < closedCellCount && lumpAttempt < lumpAttemptLimit;
      lumpAttempt += 1
    ) {
      const isHole = remainingHoleCount > 0;
      const cellCount = Math.min(
        closedCellCount - closedCount,
        1 +
          Math.floor(
            random() * (isHole ? maximumHoleLumpSize : maximumNotchLumpSize),
          ),
      );
      const start = pickProblemValue(isHole ? innerCells : edgeCells, random);
      if (!open[start]) {
        continue;
      }
      const lump = growLump(
        grid,
        start,
        cellCount,
        (index) => open[index]! && (!isHole || isInnerCell(grid, index)),
        random,
      );
      if (
        isHole &&
        listNeighborCells(grid, lump, (index) => !open[index]).length > 0
      ) {
        continue;
      }
      for (const cell of lump) {
        open[cell] = false;
      }
      closedCount += lump.size;
      if (isHole) {
        remainingHoleCount -= 1;
      }
    }
    if (
      closedCount === closedCellCount &&
      remainingHoleCount === 0 &&
      isUsableFrame(grid, open)
    ) {
      return open;
    }
  }
  return null;
}

function pickPieceCellCount(random: ProblemRandom): number {
  let value = random() * totalCellCountWeight;
  for (const { cellCount, weight } of cellCountWeights) {
    if (value < weight) {
      return cellCount;
    }
    value -= weight;
  }
  return PACKING_PUZZLE_MAXIMUM_PIECE_CELL_COUNT;
}

function getRotationKey(
  { columnCount }: Grid,
  cells: ReadonlySet<number>,
): string {
  return getPackingPuzzleRotationKey(
    createPackingPuzzleShape(
      Array.from(cells, (index) => ({
        row: Math.floor(index / columnCount),
        column: index % columnCount,
      })),
    ),
  );
}

/** 4〜6マスのピースを足し合わせて作れない広さ。 */
const unfillableRegionSizes: ReadonlySet<number> = new Set([1, 2, 3, 7]);

/** 枠を、形の違う4〜6マスのピースに切り分ける。取り残しを減らすため、周りの空きが最も少ないマスから伸ばす。 */
function dissectFrame(
  grid: Grid,
  frame: readonly boolean[],
  random: ProblemRandom,
): Set<number>[] | null {
  const open = [...frame];
  const pieces: Set<number>[] = [];
  const usedKeys = new Set<string>();
  while (open.some(Boolean)) {
    const openNeighborCounts = open.map((isOpen, index) =>
      isOpen
        ? grid.neighbors[index]!.filter((neighbor) => open[neighbor]).length
        : Number.POSITIVE_INFINITY,
    );
    const lowest = Math.min(...openNeighborCounts);
    const start = pickProblemValue(
      openNeighborCounts.flatMap((count, index) =>
        count === lowest ? [index] : [],
      ),
      random,
    );
    const cellCount = pickPieceCellCount(random);
    let piece: Set<number>;
    let key: string;
    let regrowthCount = 0;
    do {
      piece = growLump(grid, start, cellCount, (index) => open[index]!, random);
      key = getRotationKey(grid, piece);
      regrowthCount += 1;
    } while (
      piece.size >= PACKING_PUZZLE_MINIMUM_PIECE_CELL_COUNT &&
      usedKeys.has(key) &&
      regrowthCount < regrowthLimit
    );
    if (
      piece.size < PACKING_PUZZLE_MINIMUM_PIECE_CELL_COUNT ||
      usedKeys.has(key)
    ) {
      return null;
    }
    usedKeys.add(key);
    for (const cell of piece) {
      open[cell] = false;
    }
    if (
      listRegionSizes(grid, open).some((size) =>
        unfillableRegionSizes.has(size),
      )
    ) {
      return null;
    }
    pieces.push(piece);
  }
  return pieces;
}

/** 左上から出た順に記号を付ける。切り分けた順は、答えの手がかりになるので残さない。 */
function formatGrid(
  { rowCount, columnCount }: Grid,
  pieces: readonly ReadonlySet<number>[],
): string {
  const letters = new Map<ReadonlySet<number>, string>();
  const notations = Array.from(
    { length: rowCount * columnCount },
    (_, index) => {
      const piece = pieces.find((cells) => cells.has(index));
      if (!piece) {
        return "#";
      }
      const letter =
        letters.get(piece) ??
        String.fromCharCode("A".charCodeAt(0) + letters.size);
      letters.set(piece, letter);
      return letter;
    },
  );
  return Array.from({ length: rowCount }, (_, row) =>
    notations.slice(row * columnCount, (row + 1) * columnCount).join(""),
  ).join("/");
}

/** 難易度は指定できない。問題集の生成スクリプトが、できた候補を分類して各難易度へ振り分ける。 */
export function generatePackingPuzzleCandidate(
  seed: string,
  conditions: PackingPuzzleCandidateConditions,
): PackingPuzzleCandidateResult {
  const random = createProblemSeededRandom(seed);
  const grid = createGrid(conditions.rowCount, conditions.columnCount);
  const frame = createFrame(grid, conditions, random);
  if (frame === null) {
    return { status: "rejected", reason: "no-frame" };
  }
  for (let attempt = 0; attempt < dissectionAttemptLimit; attempt += 1) {
    const pieces = dissectFrame(grid, frame, random);
    if (pieces !== null) {
      const formatted = formatGrid(grid, pieces);
      return {
        status: "generated",
        grid: formatted,
        difficultyAnalysis: analyzePackingPuzzleDifficulty(
          parsePackingPuzzleGrid(formatted),
        ),
      };
    }
  }
  return { status: "rejected", reason: "no-dissection" };
}

/** 始めの向き。ピースごとに違って見える向きから均等に引き、回さずに解けるなら引き直す。 */
export function drawPackingPuzzleInitialRotations(grid: string): number[] {
  const orientationCounts = parsePackingPuzzleGrid(grid).pieces.map(
    ({ shape }) => countPackingPuzzleOrientations(shape),
  );
  if (orientationCounts.every((count) => count === 1)) {
    throw new RangeError("Packing puzzle must have a piece that can be turned");
  }
  const random = createProblemSeededRandom(`start-${grid}`);
  while (true) {
    const rotations = orientationCounts.map((count) =>
      Math.floor(random() * count),
    );
    if (rotations.some((rotation) => rotation > 0)) {
      return rotations;
    }
  }
}

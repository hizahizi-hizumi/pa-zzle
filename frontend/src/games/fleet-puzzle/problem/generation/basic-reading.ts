import {
  type CellSet,
  countCells,
  listCells,
  noCells,
  toCellSet,
} from "@/games/fleet-puzzle/problem/generation/cell-set";
import {
  countCellsByLine,
  type FleetPuzzleReadingBoard,
  getContinuingNeighbor,
  getDiagonalNeighbors,
  getHorizontalNeighbors,
  getSideNeighbors,
  getVerticalNeighbors,
} from "@/games/fleet-puzzle/problem/generation/reading-board";

/** 船・海と決まったマス。どちらにも無いマスは未定。 */
export type FleetPuzzleReading = {
  ships: CellSet;
  water: CellSet;
};

export function isSameReading(
  left: FleetPuzzleReading,
  right: FleetPuzzleReading,
): boolean {
  return left.ships === right.ships && left.water === right.water;
}

export function getUndecidedCells(
  { geometry }: FleetPuzzleReadingBoard,
  { ships, water }: FleetPuzzleReading,
): CellSet {
  return geometry.allCells & ~ships & ~water;
}

export function toConsistentReading(
  ships: CellSet,
  water: CellSet,
): FleetPuzzleReading | null {
  return (ships & water) === noCells ? { ships, water } : null;
}

/** 最初から見えているマスと、見えている船の形だけで決まるマス。`readsShapes` が偽なら、形を「船」としか見ない。 */
export function createInitialReading(
  { geometry, givens }: FleetPuzzleReadingBoard,
  readsShapes: boolean,
): FleetPuzzleReading {
  let ships = noCells;
  let water = noCells;
  for (const [cellIndex, given] of givens) {
    const cell = toCellSet([cellIndex]);
    if (given === "water") {
      water |= cell;
      continue;
    }
    ships |= cell;
    if (!readsShapes || given === "middle") {
      continue;
    }
    const sides = getSideNeighbors(geometry, cell);
    const continuing =
      given === "single"
        ? noCells
        : getContinuingNeighbor(geometry, cell, given);
    ships |= continuing;
    water |= sides & ~continuing;
  }
  return { ships, water };
}

/** 数字か、斜めにもくっつかない決まりに、もう合わなくなった盤面か。 */
export function isContradictory(
  { geometry, lineClues }: FleetPuzzleReadingBoard,
  { ships, water }: FleetPuzzleReading,
): boolean {
  if (
    (ships & water) !== noCells ||
    (getDiagonalNeighbors(geometry, ships) & ships) !== noCells
  ) {
    return true;
  }
  const shipCounts = countCellsByLine(geometry, ships);
  const availableCounts = countCellsByLine(
    geometry,
    geometry.allCells & ~water,
  );
  return lineClues.some(
    (clue, lineIndex) =>
      (shipCounts[lineIndex] ?? 0) > clue ||
      (availableCounts[lineIndex] ?? 0) < clue,
  );
}

/**
 * 基本の読み。船の斜めを海にし、船の数が足りた行・列の残りを海に、残り全部が船の行・列の残りを船にする。
 * 盤面全体へ同時に1回当て、合わなければ `null` を返す。
 */
export function applyBasicReading(
  { geometry, lineClues }: FleetPuzzleReadingBoard,
  { ships, water }: FleetPuzzleReading,
): FleetPuzzleReading | null {
  let nextShips = ships;
  let nextWater = water | getDiagonalNeighbors(geometry, ships);
  const undecided = geometry.allCells & ~ships & ~water;
  const shipCounts = countCellsByLine(geometry, ships);
  const undecidedCounts = countCellsByLine(geometry, undecided);
  for (const [lineIndex, line] of geometry.lines.entries()) {
    const clue = lineClues[lineIndex] ?? 0;
    const shipCount = shipCounts[lineIndex] ?? 0;
    const undecidedCount = undecidedCounts[lineIndex] ?? 0;
    if (shipCount > clue) {
      return null;
    }
    if (undecidedCount === 0) {
      continue;
    }
    if (shipCount === clue) {
      nextWater |= undecided & line;
    } else if (shipCount + undecidedCount === clue) {
      nextShips |= undecided & line;
    }
  }
  return toConsistentReading(nextShips, nextWater);
}

/** 形の読み。見えている途中のマスの向きを、盤の縁・隣の海と船・数字の残りから決める。合わなければ `null` を返す。 */
export function applyShapeReading(
  { geometry, lineClues, givens }: FleetPuzzleReadingBoard,
  { ships, water }: FleetPuzzleReading,
): FleetPuzzleReading | null {
  const { size, lines } = geometry;
  let nextShips = ships;
  let nextWater = water;

  function isBlocked(
    along: CellSet,
    across: CellSet,
    lineIndex: number,
  ): boolean {
    const line = lines[lineIndex] ?? noCells;
    return (
      countCells(along) < 2 ||
      (along & water) !== noCells ||
      (across & ships) !== noCells ||
      countCells(ships & line) + countCells(along & ~ships) >
        (lineClues[lineIndex] ?? 0)
    );
  }

  for (const [cellIndex, given] of givens) {
    if (given !== "middle") {
      continue;
    }
    const cell = toCellSet([cellIndex]);
    const horizontal = getHorizontalNeighbors(geometry, cell);
    const vertical = getVerticalNeighbors(geometry, cell);
    if (((horizontal | vertical) & ~ships & ~water) === noCells) {
      continue;
    }
    const horizontalBlocked = isBlocked(
      horizontal,
      vertical,
      Math.floor(cellIndex / size),
    );
    const verticalBlocked = isBlocked(
      vertical,
      horizontal,
      size + (cellIndex % size),
    );
    if (horizontalBlocked && verticalBlocked) {
      return null;
    }
    if (horizontalBlocked) {
      nextShips |= vertical;
      nextWater |= horizontal;
    } else if (verticalBlocked) {
      nextShips |= horizontal;
      nextWater |= vertical;
    }
  }
  return toConsistentReading(nextShips, nextWater);
}

export function listUndecidedCells(
  board: FleetPuzzleReadingBoard,
  reading: FleetPuzzleReading,
): number[] {
  return listCells(getUndecidedCells(board, reading));
}

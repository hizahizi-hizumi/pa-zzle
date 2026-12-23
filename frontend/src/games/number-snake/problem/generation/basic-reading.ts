import {
  type CellGrid,
  type CellMask,
  expandCells,
  getCellMask,
  getOnlyCellIndex,
  hasAtMostOneCell,
  NO_CELLS,
  splitCells,
} from "@/games/number-snake/problem/generation/cell-mask";
import type { NumberSnakeBoard } from "@/games/number-snake/puzzle/board";

/** 数字を、道の上の順番（0 が数字の1）で扱う。 */
export type PathOrder = number;

/** 順番ごとの、置いてあるマスの番号。まだ置いていなければ `null`。 */
export type PathCells = readonly (number | null)[];

export type ReadingState = {
  pathCells: PathCells;
  emptyCells: CellMask;
};

/** まだ置いていない順番ごとの、入れるマス。 */
export type Candidates = ReadonlyMap<PathOrder, CellMask>;

/** 続けて置いていない順番を、両側の置いてある順番で挟んだもの。 */
export type PathGap = { before: PathOrder; after: PathOrder };

export function createReadingState(
  grid: CellGrid,
  { givens }: NumberSnakeBoard,
): ReadingState {
  const pathCells: (number | null)[] = Array(givens.length).fill(null);
  let emptyCells = grid.allCells;
  givens.forEach((number, cellIndex) => {
    if (number !== null) {
      pathCells[number - 1] = cellIndex;
      emptyCells ^= getCellMask(grid, cellIndex);
    }
  });
  return { pathCells, emptyCells };
}

export function placeOne(
  grid: CellGrid,
  { pathCells, emptyCells }: ReadingState,
  order: PathOrder,
  cell: CellMask,
): ReadingState {
  const nextPathCells = [...pathCells];
  nextPathCells[order] = getOnlyCellIndex(grid, cell);
  return { pathCells: nextPathCells, emptyCells: emptyCells ^ cell };
}

/** 決まった順番をまとめて置く。2つが同じマスを要るなら `null`。 */
export function placeAll(
  grid: CellGrid,
  { pathCells, emptyCells }: ReadingState,
  decisions: ReadonlyMap<PathOrder, CellMask>,
): ReadingState | null {
  const nextPathCells = [...pathCells];
  let nextEmptyCells = emptyCells;
  for (const [order, cell] of decisions) {
    if ((nextEmptyCells & cell) === NO_CELLS) {
      return null;
    }
    nextEmptyCells ^= cell;
    nextPathCells[order] = getOnlyCellIndex(grid, cell);
  }
  return { pathCells: nextPathCells, emptyCells: nextEmptyCells };
}

export function listPathGaps(pathCells: PathCells): PathGap[] {
  const gaps: PathGap[] = [];
  let before: PathOrder | null = null;
  pathCells.forEach((cellIndex, order) => {
    if (cellIndex === null) {
      return;
    }
    if (before !== null && order - before > 1) {
      gaps.push({ before, after: order });
    }
    before = order;
  });
  return gaps;
}

function hasSeparatedPair(grid: CellGrid, pathCells: PathCells): boolean {
  return pathCells.some((cellIndex, order) => {
    const nextCellIndex = pathCells[order + 1] ?? null;
    return (
      cellIndex !== null &&
      nextCellIndex !== null &&
      ((grid.neighborMasks[cellIndex] ?? NO_CELLS) &
        getCellMask(grid, nextCellIndex)) ===
        NO_CELLS
    );
  });
}

/**
 * まだ置いていない順番ごとに、両側の置いてある数字から空きマスを通って届くマスを、何歩で届くかだけで読む。
 * 道がつながらない所か、置いてあるのに離れている続く数字があれば `null`。
 */
export function readReachableCandidates(
  grid: CellGrid,
  { pathCells, emptyCells }: ReadingState,
): Candidates | null {
  if (hasSeparatedPair(grid, pathCells)) {
    return null;
  }
  const candidates = new Map<PathOrder, CellMask>();
  for (const { before, after } of listPathGaps(pathCells)) {
    const reachedFromBefore: CellMask[] = [];
    let reached = getCellMask(grid, pathCells[before] ?? -1);
    for (let order = before + 1; order < after; order += 1) {
      reached = expandCells(grid, reached) & emptyCells;
      reachedFromBefore.push(reached);
    }
    reached = getCellMask(grid, pathCells[after] ?? -1);
    for (let order = after - 1; order > before; order -= 1) {
      reached =
        expandCells(grid, reached) &
        (reachedFromBefore[order - before - 1] ?? NO_CELLS);
      candidates.set(order, reached);
    }
    if (reached === NO_CELLS) {
      return null;
    }
  }
  return candidates;
}

/** `cell` に置いたとき、前と後ろの数字に別々のマスが残るか。 */
function hasSeparateExits(
  neighborCells: CellMask,
  previousCells: CellMask,
  nextCells: CellMask,
): boolean {
  const entries = neighborCells & previousCells;
  const exits = neighborCells & nextCells;
  return (
    entries !== NO_CELLS &&
    exits !== NO_CELLS &&
    (entries !== exits || !hasAtMostOneCell(entries))
  );
}

/**
 * 行き止まりのマスを除く。途中の数字は前と後ろに別々のマスが要るので、来たマスへ戻るしかないマスには入らない。
 * 1つ除くと隣の数字の入れるマスも減るので、変わらなくなるまで続ける。入れるマスの無い数字ができれば `null`。
 */
function excludeDeadEnds(
  grid: CellGrid,
  { pathCells }: ReadingState,
  candidates: Candidates,
): Candidates | null {
  const passable = new Map(candidates);
  for (const { before, after } of listPathGaps(pathCells)) {
    // 間が2つまでなら、前か後ろが置いてあるので、同じマスを取り合わない。
    if (after - before - 1 < 3) {
      continue;
    }
    const cellsOf = (order: PathOrder): CellMask =>
      order === before || order === after
        ? getCellMask(grid, pathCells[order] ?? -1)
        : (passable.get(order) ?? NO_CELLS);
    let changed = true;
    while (changed) {
      changed = false;
      for (let order = before + 1; order < after; order += 1) {
        const cells = cellsOf(order);
        const previousCells = cellsOf(order - 1);
        const nextCells = cellsOf(order + 1);
        const remaining = splitCells(cells)
          .filter((cell) =>
            hasSeparateExits(
              grid.neighborMasks[getOnlyCellIndex(grid, cell)] ?? NO_CELLS,
              previousCells,
              nextCells,
            ),
          )
          .reduce((mask, cell) => mask | cell, NO_CELLS);
        if (remaining === NO_CELLS) {
          return null;
        }
        if (remaining !== cells) {
          passable.set(order, remaining);
          changed = true;
        }
      }
    }
  }
  return passable;
}

/** 届くマスから行き止まりのマスを除いた、まだ置いていない順番ごとの入れるマス。行き詰まれば `null`。 */
export function readCandidates(
  grid: CellGrid,
  state: ReadingState,
): Candidates | null {
  const reachable = readReachableCandidates(grid, state);
  return reachable && excludeDeadEnds(grid, state, reachable);
}

export type CandidateCoverage = {
  /** 入る数字が1つ以上あるマス。 */
  coveredCells: CellMask;
  /** 入る数字が1つだけのマス。 */
  singleNumberCells: CellMask;
};

export function readCoverage(candidates: Candidates): CandidateCoverage {
  let once = NO_CELLS;
  let twice = NO_CELLS;
  for (const cells of candidates.values()) {
    twice |= once & cells;
    once |= cells;
  }
  return { coveredCells: once, singleNumberCells: once & ~twice };
}

/** 数字の読み: 入れるマスが1つだけの数字。 */
export function readNumberDecisions(
  candidates: Candidates,
): Map<PathOrder, CellMask> {
  return new Map(
    [...candidates].filter(([, cells]) => hasAtMostOneCell(cells)),
  );
}

/** マスの読み: 入る数字が1つだけのマス。1つの数字を2つのマスが要るなら `null`。 */
export function readCellDecisions(
  candidates: Candidates,
  { singleNumberCells }: CandidateCoverage,
): Map<PathOrder, CellMask> | null {
  const decisions = new Map<PathOrder, CellMask>();
  if (singleNumberCells === NO_CELLS) {
    return decisions;
  }
  for (const [order, cells] of candidates) {
    const required = cells & singleNumberCells;
    if (required === NO_CELLS) {
      continue;
    }
    if (!hasAtMostOneCell(required)) {
      return null;
    }
    decisions.set(order, required);
  }
  return decisions;
}

/** 入れるマスが1つだけの数字と、入る数字が1つだけのマスを全部集める。食い違えば `null`。 */
export function readBasicDecisions(
  candidates: Candidates,
): Map<PathOrder, CellMask> | null {
  const cellDecisions = readCellDecisions(candidates, readCoverage(candidates));
  if (cellDecisions === null) {
    return null;
  }
  const decisions = readNumberDecisions(candidates);
  for (const [order, cell] of cellDecisions) {
    if ((decisions.get(order) ?? cell) !== cell) {
      return null;
    }
    decisions.set(order, cell);
  }
  return decisions;
}

/** 見て分かる行き詰まり（道が切れる・続く数字が離れる・行き止まりを避けて入れるマスの無い数字か、どの数字も入らないマスがある）が無ければ候補を返す。 */
export function readOpenCandidates(
  grid: CellGrid,
  state: ReadingState,
): Candidates | null {
  const candidates = readCandidates(grid, state);
  return candidates !== null &&
    readCoverage(candidates).coveredCells === state.emptyCells
    ? candidates
    : null;
}

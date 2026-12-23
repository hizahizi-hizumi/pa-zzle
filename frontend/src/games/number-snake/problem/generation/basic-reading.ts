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

type Triple = {
  previousCells: CellMask;
  middleCells: CellMask;
  nextCells: CellMask;
};

/** 続く3つの数字が別々のマスを順に通れるように、入れるマスを絞る。 */
function narrowTriple(
  grid: CellGrid,
  { previousCells, middleCells, nextCells }: Triple,
): Triple {
  const narrowed = {
    previousCells: NO_CELLS,
    middleCells: NO_CELLS,
    nextCells: NO_CELLS,
  };
  for (const middleCell of splitCells(middleCells)) {
    const neighborCells =
      grid.neighborMasks[getOnlyCellIndex(grid, middleCell)] ?? NO_CELLS;
    const entries = neighborCells & previousCells;
    const exits = neighborCells & nextCells;
    // 片方が使えるマスが1つだけなら、もう片方はそのマスを使えない。
    const separateEntries = hasAtMostOneCell(exits)
      ? entries & ~exits
      : entries;
    const separateExits = hasAtMostOneCell(entries) ? exits & ~entries : exits;
    if (
      entries !== NO_CELLS &&
      exits !== NO_CELLS &&
      separateEntries !== NO_CELLS &&
      separateExits !== NO_CELLS
    ) {
      narrowed.previousCells |= separateEntries;
      narrowed.middleCells |= middleCell;
      narrowed.nextCells |= separateExits;
    }
  }
  return narrowed;
}

function hasExactlyTwoCells(cells: CellMask): boolean {
  const others = cells & (cells - 1n);
  return others !== NO_CELLS && hasAtMostOneCell(others);
}

/**
 * 道は同じマスを2度通れないことから、入れるマスを減らす。1つ減ると周りの入れるマスも減るので、変わらなくなるまで続ける。
 * - 続く3つの数字は、別々のマスを通る。来たマスへ戻るしかない行き止まりには入らない。
 * - 置いてある数字の前後がどちらもまだで、使えるマスが2つだけなら、その2つにほかの数字は入らない。
 * 入れるマスの無い数字ができれば `null`。
 */
function excludeRevisits(
  grid: CellGrid,
  { pathCells }: ReadingState,
  candidates: Candidates,
): Candidates | null {
  const passable = new Map(candidates);
  const cellsOf = (order: PathOrder): CellMask =>
    passable.get(order) ?? getCellMask(grid, pathCells[order] ?? Number.NaN);
  /** 3つの数字の真ん中のうち、入れるマスが減って見直すもの。 */
  const middleOrders = new Set(
    [...pathCells.keys()].filter(
      (order) =>
        order > 0 &&
        order < pathCells.length - 1 &&
        (passable.has(order) ||
          (passable.has(order - 1) && passable.has(order + 1))),
    ),
  );
  const isMiddle = new Set(middleOrders);

  function narrow(order: PathOrder, cells: CellMask): void {
    if (passable.has(order) && passable.get(order) !== cells) {
      passable.set(order, cells);
      for (const middle of [order - 1, order, order + 1]) {
        if (isMiddle.has(middle)) {
          middleOrders.add(middle);
        }
      }
    }
  }

  // 見直す途中で加えた真ん中も、同じ繰り返しの中で見る。
  for (const order of middleOrders) {
    middleOrders.delete(order);
    const { previousCells, middleCells, nextCells } = narrowTriple(grid, {
      previousCells: cellsOf(order - 1),
      middleCells: cellsOf(order),
      nextCells: cellsOf(order + 1),
    });
    if (middleCells === NO_CELLS) {
      return null;
    }
    narrow(order - 1, previousCells);
    narrow(order, middleCells);
    narrow(order + 1, nextCells);

    const sideCells = previousCells | nextCells;
    if (!passable.has(order) && hasExactlyTwoCells(sideCells)) {
      for (const [otherOrder, cells] of passable) {
        if (otherOrder === order - 1 || otherOrder === order + 1) {
          continue;
        }
        if ((cells & ~sideCells) === NO_CELLS) {
          return null;
        }
        narrow(otherOrder, cells & ~sideCells);
      }
    }
  }
  return passable;
}

function removeCells(candidates: Candidates, removed: Candidates): Candidates {
  return removed.size === 0
    ? candidates
    : new Map(
        [...candidates].map(([order, cells]) => [
          order,
          cells & ~(removed.get(order) ?? NO_CELLS),
        ]),
      );
}

const NOTHING_REMOVED: Candidates = new Map();

/** まだ置いていない順番ごとの、入れるマス。`removed` は、ほかの読みで消した候補。行き詰まれば `null`。 */
export function readCandidates(
  grid: CellGrid,
  state: ReadingState,
  removed: Candidates = NOTHING_REMOVED,
): Candidates | null {
  const reachable = readReachableCandidates(grid, state);
  return (
    reachable && excludeRevisits(grid, state, removeCells(reachable, removed))
  );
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

/** 見て分かる行き詰まり（道が切れる・続く数字が離れる・入れるマスの無い数字か、どの数字も入らないマスがある）が無ければ候補を返す。 */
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

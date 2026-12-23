import {
  countTentsByLine,
  isTentsTreeCell,
  listTentsAdjacentIndices,
  listTentsSurroundingIndices,
  type TentsBoard,
  type TentsPlacements,
} from "@/games/tents/puzzle/board";

export type TentsLineState = "short" | "exact" | "over";

export type TentsLineStates = {
  rows: readonly TentsLineState[];
  columns: readonly TentsLineState[];
};

/** 外の数字を除いた盤面。木とテントの組は、外の数字に依らない。 */
type TentsTerrain = Pick<TentsBoard, "size" | "squares">;

export type TentsPair = { treeIndex: number; tentIndex: number };

/**
 * - `sameTreeTentIndices`: 1本の木にしか接しないテントのうち、同じ木に2つ以上あるもの。ほかの木にも接するテントは、
 *   どの木のものかを考える所を先に教えないよう含めない。
 * - `blockedTreeIndices`: 上下左右がすべて草・木・盤の端で、テントを張る所の残っていない木。
 * - `unpairableTreeIndices`: テントの数が木の数に達しても、テントが足りない木。1つのテントを取り合う木は、どれも含む。
 */
export type TentsRuleViolations = {
  touchingTentIndices: readonly number[];
  treelessTentIndices: readonly number[];
  sameTreeTentIndices: readonly number[];
  blockedTreeIndices: readonly number[];
  unpairableTreeIndices: readonly number[];
  overfilledRows: readonly number[];
  overfilledColumns: readonly number[];
};

function listTreeIndices(board: TentsTerrain): number[] {
  return board.squares.flatMap((square, cellIndex) =>
    square === "tree" ? [cellIndex] : [],
  );
}

function listTentIndices(placements: TentsPlacements): number[] {
  return placements.flatMap((placement, cellIndex) =>
    placement === "tent" ? [cellIndex] : [],
  );
}

function listAdjacentTentIndices(
  board: TentsTerrain,
  placements: TentsPlacements,
  treeIndex: number,
): number[] {
  return listTentsAdjacentIndices(board.size, treeIndex).filter(
    (cellIndex) => placements[cellIndex] === "tent",
  );
}

/** 木とテントを1つずつ、できるだけ多く組にする。キーはテント、値は組になる木。 */
function matchTreesByTent(
  board: TentsTerrain,
  placements: TentsPlacements,
): Map<number, number> {
  const treeByTent = new Map<number, number>();

  // 空いているテントが無い木は、先に組にした木を別のテントへ移して空けられるかを順にたどる。
  function pairTree(treeIndex: number, triedTents: Set<number>): boolean {
    for (const tentIndex of listAdjacentTentIndices(
      board,
      placements,
      treeIndex,
    )) {
      if (triedTents.has(tentIndex)) {
        continue;
      }
      triedTents.add(tentIndex);
      const pairedTree = treeByTent.get(tentIndex);
      if (pairedTree === undefined || pairTree(pairedTree, triedTents)) {
        treeByTent.set(tentIndex, treeIndex);
        return true;
      }
    }
    return false;
  }

  for (const treeIndex of listTreeIndices(board)) {
    pairTree(treeIndex, new Set());
  }
  return treeByTent;
}

/** 木とテントの組。組にできない木とテントは含めない。 */
export function listTentsPairs(
  board: TentsTerrain,
  placements: TentsPlacements,
): TentsPair[] {
  return Array.from(
    matchTreesByTent(board, placements),
    ([tentIndex, treeIndex]) => ({ treeIndex, tentIndex }),
  ).sort((left, right) => left.treeIndex - right.treeIndex);
}

function findUnpairableTreeIndices(
  board: TentsBoard,
  placements: TentsPlacements,
): number[] {
  const treeIndices = listTreeIndices(board);
  if (listTentIndices(placements).length < treeIndices.length) {
    return [];
  }

  // 組の作り方で余る木が変わるので、余った木と同じテントを取り合う木まで広げる。
  const treeByTent = matchTreesByTent(board, placements);
  const pairedTrees = new Set(treeByTent.values());
  const unpairable = new Set(
    treeIndices.filter((treeIndex) => !pairedTrees.has(treeIndex)),
  );
  for (const treeIndex of unpairable) {
    for (const tentIndex of listAdjacentTentIndices(
      board,
      placements,
      treeIndex,
    )) {
      const rivalTree = treeByTent.get(tentIndex);
      if (rivalTree !== undefined) {
        unpairable.add(rivalTree);
      }
    }
  }
  return [...unpairable].sort((left, right) => left - right);
}

function listAdjacentTreeIndices(
  board: TentsTerrain,
  tentIndex: number,
): number[] {
  return listTentsAdjacentIndices(board.size, tentIndex).filter((cellIndex) =>
    isTentsTreeCell(board, cellIndex),
  );
}

function findSameTreeTentIndices(
  board: TentsBoard,
  tentIndices: readonly number[],
): number[] {
  const onlyTreeByTent = new Map<number, number>();
  for (const tentIndex of tentIndices) {
    const [treeIndex, ...otherTrees] = listAdjacentTreeIndices(
      board,
      tentIndex,
    );
    if (treeIndex !== undefined && otherTrees.length === 0) {
      onlyTreeByTent.set(tentIndex, treeIndex);
    }
  }
  return Array.from(onlyTreeByTent).flatMap(([tentIndex, treeIndex]) =>
    Array.from(onlyTreeByTent).some(
      ([otherTent, otherTree]) =>
        otherTent !== tentIndex && otherTree === treeIndex,
    )
      ? [tentIndex]
      : [],
  );
}

function isTreeBlocked(
  board: TentsBoard,
  placements: TentsPlacements,
  treeIndex: number,
): boolean {
  return listTentsAdjacentIndices(board.size, treeIndex).every(
    (cellIndex) =>
      isTentsTreeCell(board, cellIndex) || placements[cellIndex] === "grass",
  );
}

function compareLineCount(actual: number, expected: number): TentsLineState {
  if (actual < expected) {
    return "short";
  }
  return actual === expected ? "exact" : "over";
}

export function getTentsLineStates(
  board: TentsBoard,
  placements: TentsPlacements,
): TentsLineStates {
  const placed = countTentsByLine(board.size, placements);
  return {
    rows: board.rowTentCounts.map((count, row) =>
      compareLineCount(placed.rowTentCounts[row] ?? 0, count),
    ),
    columns: board.columnTentCounts.map((count, column) =>
      compareLineCount(placed.columnTentCounts[column] ?? 0, count),
    ),
  };
}

function listOverfilledLines(states: readonly TentsLineState[]): number[] {
  return states.flatMap((state, line) => (state === "over" ? [line] : []));
}

export function findTentsRuleViolations(
  board: TentsBoard,
  placements: TentsPlacements,
): TentsRuleViolations {
  const tentIndices = listTentIndices(placements);
  const lineStates = getTentsLineStates(board, placements);
  return {
    touchingTentIndices: tentIndices.filter((tentIndex) =>
      listTentsSurroundingIndices(board.size, tentIndex).some(
        (cellIndex) => placements[cellIndex] === "tent",
      ),
    ),
    treelessTentIndices: tentIndices.filter(
      (tentIndex) => listAdjacentTreeIndices(board, tentIndex).length === 0,
    ),
    sameTreeTentIndices: findSameTreeTentIndices(board, tentIndices),
    blockedTreeIndices: listTreeIndices(board).filter((treeIndex) =>
      isTreeBlocked(board, placements, treeIndex),
    ),
    unpairableTreeIndices: findUnpairableTreeIndices(board, placements),
    overfilledRows: listOverfilledLines(lineStates.rows),
    overfilledColumns: listOverfilledLines(lineStates.columns),
  };
}

export function hasTentsRuleViolation(
  violations: TentsRuleViolations,
): boolean {
  return Object.values(violations).some((indices) => indices.length > 0);
}

export function isTentsSolved(
  board: TentsBoard,
  placements: TentsPlacements,
): boolean {
  const treeCount = listTreeIndices(board).length;
  const { rows, columns } = getTentsLineStates(board, placements);
  return (
    listTentIndices(placements).length === treeCount &&
    [...rows, ...columns].every((state) => state === "exact") &&
    findTentsRuleViolations(board, placements).touchingTentIndices.length ===
      0 &&
    listTentsPairs(board, placements).length === treeCount
  );
}

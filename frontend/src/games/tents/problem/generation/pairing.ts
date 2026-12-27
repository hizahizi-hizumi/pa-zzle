import {
  type CellSet,
  countCells,
  emptyCellSet,
  hasSingleCell,
  listCells,
} from "@/games/tents/problem/generation/cell-set";
import {
  getCellsAt,
  type TentsReadingBoard,
  type TentsReadingState,
} from "@/games/tents/problem/generation/reading-board";

/**
 * 決まる所から順にたどった、木とテントの組。
 * - `settledTrees`・`pairedTents`: 相手の決まった木とテント。
 * - `requiredCells`: 相手の決まっていない木に、張れる所が1つだけ残った未定のマス。
 */
export type TentsPairing = {
  settledTrees: CellSet;
  pairedTents: CellSet;
  requiredCells: CellSet;
};

/** 相手の候補が1つだけの、テントと木の組を集める。組の相手が残らない所があれば `null`。 */
function findSinglePairs(
  board: TentsReadingBoard,
  { tents, grass }: TentsReadingState,
  settledTrees: CellSet,
  pairedTents: CellSet,
): { tentByTree: Map<CellSet, CellSet>; requiredCells: CellSet } | null {
  const tentByTree = new Map<CellSet, CellSet>();
  let requiredCells = emptyCellSet;

  for (const tent of listCells(tents & ~pairedTents)) {
    const trees =
      getCellsAt(board.adjacentCells, tent) & board.trees & ~settledTrees;
    if (trees === 0n) {
      return null;
    }
    if (hasSingleCell(trees)) {
      if (tentByTree.has(trees)) {
        return null;
      }
      tentByTree.set(trees, getCellsAt(board.cells, tent));
    }
  }
  for (const treeIndex of board.treeIndices) {
    const tree = getCellsAt(board.cells, treeIndex);
    if ((settledTrees & tree) !== 0n) {
      continue;
    }
    const spots =
      getCellsAt(board.adjacentCells, treeIndex) & ~grass & ~pairedTents;
    if (spots === 0n) {
      return null;
    }
    if (!hasSingleCell(spots)) {
      continue;
    }
    if ((spots & tents) === 0n) {
      requiredCells |= spots;
    } else if ((tentByTree.get(tree) ?? spots) === spots) {
      tentByTree.set(tree, spots);
    } else {
      return null;
    }
  }
  return { tentByTree, requiredCells };
}

/** 組の相手が1つに決まる木とテントを除いていき、変わらなくなるまで続ける。組めない所があれば `null`。 */
export function findTentsPairing(
  board: TentsReadingBoard,
  state: TentsReadingState,
): TentsPairing | null {
  let settledTrees = emptyCellSet;
  let pairedTents = emptyCellSet;
  while (true) {
    const found = findSinglePairs(board, state, settledTrees, pairedTents);
    if (!found) {
      return null;
    }
    const { tentByTree, requiredCells } = found;
    if (tentByTree.size === 0) {
      return { settledTrees, pairedTents, requiredCells };
    }
    let newlyPaired = emptyCellSet;
    for (const [tree, tent] of tentByTree) {
      if ((newlyPaired & tent) !== 0n) {
        return null;
      }
      newlyPaired |= tent;
      settledTrees |= tree;
    }
    pairedTents |= newlyPaired;
  }
}

/** `members` の全部を、上下左右の `targets` へ1対1で割り当てられるか。 */
function canMatchAll(
  { adjacentCells }: TentsReadingBoard,
  members: CellSet,
  targets: CellSet,
): boolean {
  const memberByTarget = new Map<number, number>();

  function assign(member: number, visited: Set<number>): boolean {
    return listCells(getCellsAt(adjacentCells, member) & targets).some(
      function assignTarget(target) {
        if (visited.has(target)) {
          return false;
        }
        visited.add(target);
        const occupant = memberByTarget.get(target);
        if (occupant !== undefined && !assign(occupant, visited)) {
          return false;
        }
        memberByTarget.set(target, member);
        return true;
      },
    );
  }

  return listCells(members).every((member) => assign(member, new Set()));
}

/** `tents` の全部を `availableTrees` のどれかと、`requiredTrees` の全部を `tents` のどれかと組にできるか。 */
export function canPairTents(
  board: TentsReadingBoard,
  tents: CellSet,
  requiredTrees: CellSet,
  availableTrees: CellSet,
): boolean {
  return (
    canMatchAll(board, tents, availableTrees) &&
    canMatchAll(board, requiredTrees, tents)
  );
}

/** 答えのテントと木の組の付け方が、ちょうど1通りか。 */
export function hasUniqueTentsPairing(
  { adjacentCells, cells, trees }: TentsReadingBoard,
  tents: CellSet,
): boolean {
  const order = listCells(tents)
    .map((tent) => getCellsAt(adjacentCells, tent) & trees)
    .sort((left, right) => countCells(left) - countCells(right));

  function countPairings(position: number, usedTrees: CellSet): number {
    const candidates = order[position];
    if (candidates === undefined) {
      return 1;
    }
    let count = 0;
    for (const tree of listCells(candidates & ~usedTrees)) {
      count += countPairings(position + 1, usedTrees | getCellsAt(cells, tree));
      if (count > 1) {
        break;
      }
    }
    return count;
  }

  return countPairings(0, emptyCellSet) === 1;
}

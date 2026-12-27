import {
  findLookaheadDecision,
  listImmediateContradictions,
} from "@/games/number-snake/problem/generation/assumption-reading";
import {
  type Candidates,
  createReadingState,
  type PathOrder,
  placeAll,
  type ReadingState,
  readBasicDecisions,
  readCandidates,
} from "@/games/number-snake/problem/generation/basic-reading";
import {
  type CellGrid,
  type CellMask,
  countCells,
  createCellGrid,
  NO_CELLS,
  splitCells,
} from "@/games/number-snake/problem/generation/cell-mask";
import type { NumberSnakeBoard } from "@/games/number-snake/puzzle/board";

const MAXIMUM_CELL_ELIMINATIONS = 5;

type NumberGroup = { orders: readonly PathOrder[]; cells: CellMask };

/** 2つか3つの数字が、同じ数のマスを使い切る組。 */
function listFullGroups(candidates: Candidates): NumberGroup[] {
  const maximumGroupSize = 3;
  const narrow = [...candidates].filter(
    ([, cells]) => countCells(cells) <= maximumGroupSize,
  );
  function extend(group: NumberGroup, from: number): NumberGroup[] {
    return narrow.slice(from).flatMap(([order, cells], index) => {
      const next = {
        orders: [...group.orders, order],
        cells: group.cells | cells,
      };
      const size = countCells(next.cells);
      if (size > maximumGroupSize) {
        return [];
      }
      return [
        ...(next.orders.length > 1 && size === next.orders.length
          ? [next]
          : []),
        ...(next.orders.length < maximumGroupSize
          ? extend(next, from + index + 1)
          : []),
      ];
    });
  }
  return extend({ orders: [], cells: NO_CELLS }, 0);
}

/** 入る数字が同じ2つだけの、2つのマス。 */
function listSharedCellPairs(candidates: Candidates): NumberGroup[] {
  const ordersByCell = new Map<CellMask, PathOrder[]>();
  for (const [order, cells] of candidates) {
    for (const cell of splitCells(cells)) {
      ordersByCell.set(cell, [...(ordersByCell.get(cell) ?? []), order]);
    }
  }
  return [
    ...Map.groupBy(
      [...ordersByCell].filter(([, orders]) => orders.length === 2),
      ([, orders]) => orders.join(),
    ).values(),
  ].flatMap((sharing) =>
    sharing.length === 2 && sharing[0]
      ? [
          {
            orders: sharing[0][1],
            cells: sharing.reduce((mask, [cell]) => mask | cell, NO_CELLS),
          },
        ]
      : [],
  );
}

/** 組1つから消せる候補。 */
function listGroupRemovals(candidates: Candidates): Candidates[] {
  const outsideFullGroups = listFullGroups(candidates).map(
    ({ orders, cells }) =>
      new Map(
        [...candidates.keys()]
          .filter((order) => !orders.includes(order))
          .map((order) => [order, cells]),
      ),
  );
  const outsideSharedCells = listSharedCellPairs(candidates).map(
    ({ orders, cells }) =>
      new Map(
        orders.map((order) => [
          order,
          (candidates.get(order) ?? NO_CELLS) & ~cells,
        ]),
      ),
  );
  return [...outsideFullGroups, ...outsideSharedCells];
}

/** 見つけにくい読みを1つ使い、消した候補を除いて読み直すと決まる所を、全部集める。 */
function readHardDecisions(
  grid: CellGrid,
  state: ReadingState,
  candidates: Candidates,
): Map<PathOrder, CellMask> {
  const removals = [
    ...listGroupRemovals(candidates),
    ...listImmediateContradictions(
      grid,
      state,
      candidates,
      MAXIMUM_CELL_ELIMINATIONS,
    ).map(({ order, cell }) => new Map([[order, cell]])),
  ];
  return new Map(
    removals.flatMap((removed) => {
      const narrowed = readCandidates(grid, state, removed);
      return [...((narrowed && readBasicDecisions(narrowed)) ?? [])];
    }),
  );
}

type StrongStep = {
  decisions: ReadonlyMap<PathOrder, CellMask>;
  requiresLookahead: boolean;
};

function findNextStep(
  grid: CellGrid,
  state: ReadingState,
  candidates: Candidates,
): StrongStep | null {
  const basicDecisions = readBasicDecisions(candidates);
  if (basicDecisions === null || basicDecisions.size > 0) {
    return (
      basicDecisions && { decisions: basicDecisions, requiresLookahead: false }
    );
  }
  const hardDecisions = readHardDecisions(grid, state, candidates);
  if (hardDecisions.size > 0) {
    return { decisions: hardDecisions, requiresLookahead: false };
  }
  const assumed = findLookaheadDecision(
    grid,
    state,
    candidates,
    MAXIMUM_CELL_ELIMINATIONS,
  );
  return (
    assumed && {
      decisions: assumed.decisions,
      requiresLookahead: assumed.depth > 0,
    }
  );
}

/**
 * 見つけにくい読みまで使う人が解いても、仮に置いた先をたどることになる回数。`traceNumberSnakeHumanSolve` で解ける盤面を渡す。
 * 見つけにくい読みは、2つか3つの数字が同じ数のマスを使い切ること、2つのマスに入る数字が同じ2つだけなこと、
 * 1つのマスに入る数字を5つまで消すこと、すぐ行き詰まる候補を1つ消して周りを読み直すこと。
 */
export function countNumberSnakeStrongLookaheads(
  board: NumberSnakeBoard,
): number {
  const grid = createCellGrid(board.size);
  let state = createReadingState(grid, board);
  let lookaheadCount = 0;
  while (state.emptyCells !== NO_CELLS) {
    const candidates = readCandidates(grid, state);
    const step = candidates && findNextStep(grid, state, candidates);
    const nextState = step && placeAll(grid, state, step.decisions);
    if (!nextState) {
      throw new RangeError("Board must be solvable by the human solver");
    }
    lookaheadCount += step.requiresLookahead ? 1 : 0;
    state = nextState;
  }
  return lookaheadCount;
}

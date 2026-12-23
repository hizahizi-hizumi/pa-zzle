import {
  CELL_EDGE_SLOTS,
  type LineConnectReadingGrid,
  markLineEdges,
} from "@/games/line-connect/problem/generation/reading-grid";
import {
  LINE_CONNECT_NO_CONFLICT,
  type LineConnectReadingOptions,
  LineConnectReadingState,
} from "@/games/line-connect/problem/generation/reading-state";
import { traceDecidedLines } from "@/games/line-connect/problem/generation/solution-lines";
import type { LineConnectPair } from "@/games/line-connect/puzzle/board";

export type LineConnectSearchResult =
  | { status: "found"; edgeStates: Int8Array; nodeCount: number }
  | { status: "none"; nodeCount: number }
  | { status: "node-limit" };

export type LineConnectSolutionCheck =
  | { status: "unique"; lines: number[][] }
  | { status: "no-solution" | "multiple-solutions" | "search-limit" };

type NodeBudget = { limit: number; used: number };

const connectedReading = {
  roundLimit: Number.POSITIVE_INFINITY,
  cutOffCheck: "at-end",
  checksCrossing: false,
  checksBottleneck: false,
  checksInterchangeable: false,
} as const satisfies LineConnectReadingOptions;

/** どの丸どうしが組かを使わない読みでは、組の両端が届くかを見られない。 */
const unpairedReading = {
  ...connectedReading,
  cutOffCheck: "none",
} as const satisfies LineConnectReadingOptions;

/** 枝分かれの少ないマスを、線の端を優先して選ぶ。 */
function pickCell({
  grid,
  neededCounts,
  undecidedCounts,
  lineNumbers,
}: LineConnectReadingState): number {
  let best = Number.POSITIVE_INFINITY;
  let bestCell = 0;
  for (let cell = 0; cell < grid.cellCount; cell += 1) {
    if (neededCounts[cell] === 0 || undecidedCounts[cell] === 0) {
      continue;
    }
    const cost = undecidedCounts[cell]! * 2 + (lineNumbers[cell] === 0 ? 3 : 0);
    if (cost < best) {
      best = cost;
      bestCell = cell;
    }
  }
  return bestCell;
}

function pickUndecidedEdge(
  { grid, edgeStates }: LineConnectReadingState,
  cell: number,
  preferredEdges?: Uint8Array,
): number {
  const undecided = Array.from(
    grid.cellEdges.subarray(
      cell * CELL_EDGE_SLOTS,
      (cell + 1) * CELL_EDGE_SLOTS,
    ),
  ).filter((edge) => edge >= 0 && edgeStates[edge]! < 0);
  return (
    undecided.find((edge) => preferredEdges?.[edge] === 1) ?? undecided[0]!
  );
}

function decideAndRead(
  state: LineConnectReadingState,
  edge: number,
  passes: boolean,
  reading: LineConnectReadingOptions,
): boolean {
  state.clearTouched();
  return (
    state.decide(edge, passes) &&
    state.advance(reading) === LINE_CONNECT_NO_CONFLICT
  );
}

/** 解が見つかれば true（盤面は解のまま）、無ければ false、局面の上限に達したら null。 */
function completeByTrial(
  state: LineConnectReadingState,
  budget: NodeBudget,
  reading: LineConnectReadingOptions,
): boolean | null {
  if (budget.used >= budget.limit) {
    return null;
  }
  budget.used += 1;
  if (state.undecidedEdgeCount === 0) {
    return true;
  }
  const edge = pickUndecidedEdge(state, pickCell(state));
  for (const passes of [true, false]) {
    const { mark } = state;
    if (decideAndRead(state, edge, passes, reading)) {
      const isCompleted = completeByTrial(state, budget, reading);
      if (isCompleted !== false) {
        return isCompleted;
      }
    }
    state.rewind(mark);
  }
  return false;
}

/**
 * 分かっている答え `lines` とちがう埋め方を探す。答えの辺を1本ずつちがう向きに決め、その先に解があるかを全部調べる。
 * `hidesPairs` なら、どの丸どうしが組かを知らないとして探す。
 */
export function findOtherLineConnectSolution(
  grid: LineConnectReadingGrid,
  pairs: readonly LineConnectPair[],
  lines: readonly (readonly number[])[],
  {
    nodeLimit,
    hidesPairs = false,
  }: { nodeLimit: number; hidesPairs?: boolean },
): LineConnectSearchResult {
  const reading = hidesPairs ? unpairedReading : connectedReading;
  const solutionEdges = markLineEdges(grid, lines);
  const state = new LineConnectReadingState(grid);
  state.load(pairs, hidesPairs);
  const budget = { limit: nodeLimit, used: 0 };
  state.advance(reading);
  while (state.undecidedEdgeCount > 0) {
    const edge = pickUndecidedEdge(state, pickCell(state), solutionEdges);
    const passesInSolution = solutionEdges[edge] === 1;
    const { mark } = state;
    if (decideAndRead(state, edge, !passesInSolution, reading)) {
      const isCompleted = completeByTrial(state, budget, reading);
      if (isCompleted === null) {
        return { status: "node-limit" };
      }
      if (isCompleted) {
        return {
          status: "found",
          edgeStates: state.edgeStates.slice(),
          nodeCount: budget.used,
        };
      }
    }
    state.rewind(mark);
    if (!decideAndRead(state, edge, passesInSolution, reading)) {
      throw new Error("The given Line Connect lines are not a solution");
    }
  }
  return { status: "none", nodeCount: budget.used };
}

/** 答えが1通りかを、総当たりで確かめる。 */
export function checkLineConnectSolution(
  grid: LineConnectReadingGrid,
  pairs: readonly LineConnectPair[],
  nodeLimit: number,
): LineConnectSolutionCheck {
  const state = new LineConnectReadingState(grid);
  state.load(pairs);
  const isCompleted =
    state.advance(connectedReading) === LINE_CONNECT_NO_CONFLICT &&
    completeByTrial(state, { limit: nodeLimit, used: 0 }, connectedReading);
  if (isCompleted === null) {
    return { status: "search-limit" };
  }
  if (!isCompleted) {
    return { status: "no-solution" };
  }
  const lines = traceDecidedLines(grid, pairs, state.edgeStates);
  switch (
    findOtherLineConnectSolution(grid, pairs, lines, { nodeLimit }).status
  ) {
    case "none":
      return { status: "unique", lines };
    case "found":
      return { status: "multiple-solutions" };
    case "node-limit":
      return { status: "search-limit" };
  }
}

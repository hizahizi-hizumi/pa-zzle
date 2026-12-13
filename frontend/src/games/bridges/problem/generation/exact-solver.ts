import {
  applyBridgeCrossings,
  areAllBridgeComponentsJoined,
  type BridgeBounds,
  BridgesContradiction,
  type BridgesSolverContext,
  canBridgesStillConnect,
  copyBridgeBounds,
  createBridgesSolverContext,
  createInitialBridgeBounds,
  hasClosedBridgeComponent,
} from "@/games/bridges/problem/generation/bridge-bounds";
import type { BridgesBoard } from "@/games/bridges/puzzle/board";

export type BridgesSolutionCountOptions = {
  limit: number;
  ignoresConnectivity?: boolean;
  nodeLimit: number;
};

export type BridgesSolutionCount = {
  solutionCount: number;
  nodeCount: number;
  exceededNodeLimit: boolean;
  firstSolution: readonly number[] | null;
};

function propagateExactly(
  context: BridgesSolverContext,
  bounds: BridgeBounds,
  usesConnectivity: boolean,
): void {
  const { network, clues } = context;
  const { lower, upper } = bounds;
  let changed = true;
  while (changed) {
    changed = false;
    applyBridgeCrossings(context, bounds);
    for (const [island, edges] of network.islandEdges.entries()) {
      const clue = clues[island]!;
      let lowerSum = 0;
      let upperSum = 0;
      for (const edge of edges) {
        lowerSum += lower[edge]!;
        upperSum += upper[edge]!;
      }
      if (lowerSum > clue || upperSum < clue) {
        throw new BridgesContradiction();
      }
      for (const edge of edges) {
        const atLeast = clue - (upperSum - upper[edge]!);
        const atMost = clue - (lowerSum - lower[edge]!);
        if (atLeast > lower[edge]!) {
          lower[edge] = atLeast;
          changed = true;
        }
        if (atMost < upper[edge]!) {
          upper[edge] = atMost;
          changed = true;
        }
        if (lower[edge]! > upper[edge]!) {
          throw new BridgesContradiction();
        }
      }
    }
    if (usesConnectivity && !changed) {
      if (
        hasClosedBridgeComponent(context, lower) ||
        !canBridgesStillConnect(context, upper)
      ) {
        throw new BridgesContradiction();
      }
    }
  }
}

function selectBranchEdge(
  { network, endpoints }: BridgesSolverContext,
  { lower, upper }: BridgeBounds,
): number | null {
  let best: number | null = null;
  let bestWidth = Number.POSITIVE_INFINITY;
  let bestDegree = Number.POSITIVE_INFINITY;
  for (const [edge, [from, to]] of endpoints.entries()) {
    const width = upper[edge]! - lower[edge]!;
    if (width === 0) {
      continue;
    }
    const degree =
      network.islandEdges[from]!.length + network.islandEdges[to]!.length;
    if (width < bestWidth || (width === bestWidth && degree < bestDegree)) {
      best = edge;
      bestWidth = width;
      bestDegree = degree;
    }
  }
  return best;
}

export function countBridgesSolutions(
  board: BridgesBoard,
  {
    limit,
    ignoresConnectivity = false,
    nodeLimit,
  }: BridgesSolutionCountOptions,
): BridgesSolutionCount {
  const context = createBridgesSolverContext(board);
  const usesConnectivity = !ignoresConnectivity;
  let nodeCount = 0;
  let solutionCount = 0;
  let exceededNodeLimit = false;
  let firstSolution: number[] | null = null;

  function isFinished(): boolean {
    return solutionCount >= limit || exceededNodeLimit;
  }

  function search(bounds: BridgeBounds): void {
    if (isFinished()) {
      return;
    }
    nodeCount += 1;
    if (nodeCount > nodeLimit) {
      exceededNodeLimit = true;
      return;
    }
    try {
      propagateExactly(context, bounds, usesConnectivity);
    } catch (error) {
      if (error instanceof BridgesContradiction) {
        return;
      }
      throw error;
    }
    const edge = selectBranchEdge(context, bounds);
    if (edge === null) {
      if (
        usesConnectivity &&
        !areAllBridgeComponentsJoined(context, bounds.lower)
      ) {
        return;
      }
      solutionCount += 1;
      firstSolution ??= [...bounds.lower];
      return;
    }
    for (
      let count = bounds.upper[edge]!;
      count >= bounds.lower[edge]!;
      count -= 1
    ) {
      const branch = copyBridgeBounds(bounds);
      branch.lower[edge] = count;
      branch.upper[edge] = count;
      search(branch);
      if (isFinished()) {
        return;
      }
    }
  }

  search(createInitialBridgeBounds(context));
  return { solutionCount, nodeCount, exceededNodeLimit, firstSolution };
}
